import { rm, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
    filesOfModule,
    REQUEST_EVENT,
    SNAPSHOT_EVENT,
    summarize,
    type TestFileReport,
    type TestsSnapshot,
} from '../src/core/tests.ts';
import testsPlugin from '../src/tests.ts';

const file = (
    state: TestFileReport['state'],
    ...tests: TestFileReport['tests'][number]['state'][]
): TestFileReport => ({
    file: 'packages/a/src/a.test.ts',
    package: 'packages/a',
    state,
    tests: tests.map((s, i) => ({ name: `t${i}`, state: s })),
});

describe('summarize', () => {
    test('is idle when nothing was run', () => {
        expect(summarize([file('idle')])).toMatchObject({ state: 'idle', idle: 1 });
        expect(summarize([]).state).toBe('idle');
    });

    test('passed once every file ran without failures', () => {
        expect(summarize([file('passed', 'passed', 'skipped')])).toMatchObject({
            state: 'passed',
            passed: 1,
            skipped: 1,
        });
    });

    test('failed wins over passed, running over failed', () => {
        expect(summarize([file('failed', 'passed', 'failed')])).toMatchObject({ state: 'failed', failed: 1 });
        expect(summarize([file('failed', 'failed'), file('running')]).state).toBe('running');
    });

    test('a file error is a failure', () => {
        expect(summarize([{ ...file('failed'), error: 'boom' }]).state).toBe('failed');
    });
});

describe('filesOfModule', () => {
    const snapshot: TestsSnapshot = {
        status: 'idle',
        files: {
            a: file('idle'),
            b: { ...file('idle'), file: 'packages/ab/src/b.test.ts', package: 'packages/ab' },
            root: { ...file('idle'), file: 'test/root.test.ts', package: '' },
        },
    };

    test('gives the tests of the closest package of a module', () => {
        expect(filesOfModule(snapshot, '/packages/a/src/a.stories.ts').map((item) => item.file)).toEqual([
            'packages/a/src/a.test.ts',
        ]);
        expect(filesOfModule(snapshot, '/packages/ab/src/b.stories.ts').map((item) => item.file)).toEqual([
            'packages/ab/src/b.test.ts',
        ]);
    });

    test('falls back to the tests of the root', () => {
        expect(filesOfModule(snapshot, '/docs/home.mdx').map((item) => item.file)).toEqual(['test/root.test.ts']);
        expect(filesOfModule({ status: 'idle', files: { a: file('idle') } }, '/docs/home.mdx')).toEqual([]);
    });
});

describe('testsPlugin', () => {
    const root = fileURLToPath(new URL('./fixture', import.meta.url));
    let server: ViteDevServer;
    let socket: WebSocket;
    const snapshots: TestsSnapshot[] = [];

    /** The first snapshot, from now on, that passes the check. */
    const next = (check: (snapshot: TestsSnapshot) => boolean) =>
        new Promise<TestsSnapshot>((resolve) => {
            const listener = (event: MessageEvent) => {
                const message = JSON.parse(String(event.data));
                if (message.type === 'custom' && message.event === SNAPSHOT_EVENT && check(message.data)) {
                    socket.removeEventListener('message', listener);
                    resolve(message.data);
                }
            };
            socket.addEventListener('message', listener);
        });
    const send = (data: unknown) => socket.send(JSON.stringify({ type: 'custom', event: REQUEST_EVENT, data }));

    beforeAll(async () => {
        server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            cacheDir: join(tmpdir(), 'workbench-tests-spec'),
            server: { port: 0 },
            plugins: [testsPlugin({ include: ['tests/**/*.check.js'], config: 'tests/vitest.config.js' })],
        });
        await server.listen();
        const address = server.httpServer?.address();
        const port = typeof address === 'object' ? address?.port : undefined;
        socket = new WebSocket(`ws://localhost:${port}/?token=${server.config.webSocketToken}`, 'vite-hmr');
        socket.addEventListener('message', (event) => {
            const message = JSON.parse(String(event.data));
            if (message.event === SNAPSHOT_EVENT) {
                snapshots.push(message.data);
            }
        });
        await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
    });

    afterAll(async () => {
        socket.close();
        await server.close();
    });

    test('lists the test files with their package', async () => {
        const answer = next(() => true);
        send({ type: 'init' });
        const snapshot = await answer;
        expect(snapshot.status).toBe('idle');
        expect(Object.values(snapshot.files)).toEqual(
            expect.arrayContaining([
                { file: 'tests/pkg/math.check.js', package: 'tests/pkg', state: 'idle', tests: [] },
                { file: 'tests/root.check.js', package: '', state: 'idle', tests: [] },
            ])
        );
    });

    test('runs the files and reports their tests', async () => {
        const done = next((snapshot) => snapshot.status === 'idle');
        send({ type: 'run', files: ['tests/pkg/math.check.js'] });
        const snapshot = await done;
        expect(snapshots.some((item) => item.status === 'running')).toBe(true);
        expect(snapshot.error).toBeUndefined();
        const math = snapshot.files['tests/pkg/math.check.js'];
        expect(math?.state).toBe('failed');
        expect(math?.tests.map(({ name, state }) => ({ name, state }))).toEqual([
            { name: 'math > adds', state: 'passed' },
            { name: 'math > fails', state: 'failed' },
            { name: 'math > skips', state: 'skipped' },
        ]);
        expect(math?.tests[1]?.error).toContain('expected 2 to be 3');
        // Only the asked files run.
        expect(snapshot.files['tests/root.check.js']?.state).toBe('idle');
    }, 60000);

    test('follows the files that are added, changed and removed', async () => {
        const testFile = join(root, 'tests/live.check.js');
        const valueFile = join(root, 'tests/live-value.js');
        const runLive = async () => {
            const done = next((snapshot) => snapshot.status === 'idle');
            send({ type: 'run', files: ['tests/live.check.js'] });
            return (await done).files['tests/live.check.js'];
        };
        try {
            await writeFile(valueFile, 'export default 1;\n');
            const listed = next((snapshot) => 'tests/live.check.js' in snapshot.files);
            await writeFile(
                testFile,
                "import { expect, test } from 'vitest';\nimport value from './live-value.js';\n\ntest('value', () => {\n    expect(value).toBe(1);\n});\n"
            );
            await listed;
            expect((await runLive())?.state).toBe('passed');

            // A change of a module of the test.
            await writeFile(valueFile, 'export default 2;\n');
            await new Promise((resolve) => setTimeout(resolve, 500));
            expect((await runLive())?.state).toBe('failed');

            // A change of the test.
            await writeFile(
                testFile,
                "import { expect, test } from 'vitest';\nimport value from './live-value.js';\n\ntest('value', () => {\n    expect(value).toBe(2);\n});\n"
            );
            await new Promise((resolve) => setTimeout(resolve, 500));
            expect((await runLive())?.state).toBe('passed');

            const removed = next((snapshot) => !('tests/live.check.js' in snapshot.files));
            await rm(testFile);
            await removed;
        } finally {
            await rm(testFile, { force: true });
            await rm(valueFile, { force: true });
        }
    }, 60000);
});

describe('testsPlugin, in middleware mode', () => {
    test('closes Vitest with the server', async () => {
        const root = fileURLToPath(new URL('./fixture', import.meta.url));
        const httpServer = createHttpServer();
        const server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            cacheDir: join(tmpdir(), 'workbench-tests-spec-middleware'),
            server: { middlewareMode: true, hmr: { server: httpServer } },
            plugins: [testsPlugin({ include: ['tests/**/*.check.js'], config: 'tests/vitest.close.config.js' })],
        });
        httpServer.on('request', server.middlewares);
        await new Promise<void>((resolve) => httpServer.listen(0, resolve));
        const address = httpServer.address();
        const port = typeof address === 'object' ? address?.port : undefined;
        const socket = new WebSocket(`ws://localhost:${port}/?token=${server.config.webSocketToken}`, 'vite-hmr');
        await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
        try {
            const done = new Promise<void>((resolve) => {
                socket.addEventListener('message', (event) => {
                    const message = JSON.parse(String(event.data));
                    if (
                        message.event === SNAPSHOT_EVENT &&
                        message.data.files['tests/root.check.js']?.state === 'passed'
                    ) {
                        resolve();
                    }
                });
            });
            socket.send(
                JSON.stringify({
                    type: 'custom',
                    event: REQUEST_EVENT,
                    data: { type: 'run', files: ['tests/root.check.js'] },
                })
            );
            await done;
        } finally {
            socket.close();
            await server.close();
            httpServer.close();
        }
        expect((globalThis as { __workbenchTestsClosed?: boolean }).__workbenchTestsClosed).toBe(true);
    }, 60000);
});

describe('testsPlugin, when Vitest fails to start', () => {
    const root = fileURLToPath(new URL('./fixture', import.meta.url));
    let server: ViteDevServer;
    let socket: WebSocket;

    beforeAll(async () => {
        server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            cacheDir: join(tmpdir(), 'workbench-tests-spec-missing'),
            server: { port: 0 },
            plugins: [testsPlugin({ include: ['tests/**/*.check.js'], config: 'tests/missing.config.js' })],
        });
        await server.listen();
        const address = server.httpServer?.address();
        const port = typeof address === 'object' ? address?.port : undefined;
        socket = new WebSocket(`ws://localhost:${port}/?token=${server.config.webSocketToken}`, 'vite-hmr');
        await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
    });

    afterAll(async () => {
        socket.close();
        await server.close();
    });

    test('reports the error of a run cancelled while starting', async () => {
        const done = new Promise<TestsSnapshot>((resolve) => {
            socket.addEventListener('message', (event) => {
                const message = JSON.parse(String(event.data));
                if (message.event === SNAPSHOT_EVENT && message.data.status === 'idle' && message.data.error) {
                    resolve(message.data);
                }
            });
        });
        const send = (data: unknown) => socket.send(JSON.stringify({ type: 'custom', event: REQUEST_EVENT, data }));
        send({ type: 'run' });
        send({ type: 'cancel' });
        expect((await done).error).toBeTruthy();
        // The cancel of the failed start must not leave an unhandled rejection, which fails this run of the tests.
        send({ type: 'cancel' });
        await new Promise((resolve) => setTimeout(resolve, 100));
    }, 60000);
});
