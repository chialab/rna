import { readFile, rm, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { buildStoriesIndex } from '../lib/indexer.js';
import testsPlugin, { collectTests, matchTests } from '../lib/tests/index.js';
import { REQUEST_EVENT, SNAPSHOT_EVENT, summarize, testsOfEntry } from '../lib/tests/protocol.js';

/**
 * @import { Plugin, ViteDevServer } from 'vite'
 * @import { TestFileReport, TestsSnapshot } from '../lib/tests/protocol.js'
 */

const root = fileURLToPath(new URL('./fixture', import.meta.url));

/**
 * The plugins of a server of the tests, with the stories of the fixture.
 * @param {string} config
 * @returns {Plugin[]}
 */
const plugins = (config) => [
    testsPlugin({ config: `tests/${config}` }, () => buildStoriesIndex(root, ['tests/**/*.stories.js']).importPaths),
];

/**
 * @param {TestFileReport['state']} state
 * @param {TestFileReport['tests'][number]['state'][]} tests
 * @returns {TestFileReport}
 */
const file = (state, ...tests) => ({
    file: 'packages/a/src/a.test.ts',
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

describe('testsOfEntry', () => {
    /** @type {TestsSnapshot} */
    const snapshot = {
        status: 'idle',
        files: {
            'a.test.ts': { ...file('idle'), file: 'a.test.ts' },
            'b.test.ts': { ...file('idle'), file: 'b.test.ts' },
            'c.test.ts': { ...file('idle'), file: 'c.test.ts' },
        },
        modules: {
            '/a.stories.ts': {
                files: ['a.test.ts'],
                unmatched: ['./x.test.ts'],
                stories: { One: { files: ['b.test.ts', 'a.test.ts'], unmatched: ['./y.test.ts'] } },
            },
            '/c.stories.ts': { files: ['c.test.ts'], unmatched: [], stories: {} },
        },
    };
    /** @param {ReturnType<typeof testsOfEntry>} result */
    const names = (result) => ({
        files: result.files.map((item) => item.file),
        unmatched: result.unmatched,
    });

    test('gives the tests of the meta and of the story, once', () => {
        expect(names(testsOfEntry(snapshot, { importPath: '/a.stories.ts', exportName: 'One' }))).toEqual({
            files: ['a.test.ts', 'b.test.ts'],
            unmatched: ['./x.test.ts', './y.test.ts'],
        });
        expect(names(testsOfEntry(snapshot, { importPath: '/a.stories.ts', exportName: 'Two' }))).toEqual({
            files: ['a.test.ts'],
            unmatched: ['./x.test.ts'],
        });
    });

    test('gives nothing for a module without tests', () => {
        expect(names(testsOfEntry(snapshot, { importPath: '/d.stories.ts', exportName: 'One' }))).toEqual({
            files: [],
            unmatched: [],
        });
    });
});

describe('matchTests', () => {
    const module = join(root, 'tests/math.stories.js');

    test('matches paths and globs relative to the module, or to the root', () => {
        expect(matchTests(root, module, './pkg/math.check.js')).toEqual({
            files: ['tests/pkg/math.check.js'],
            unmatched: [],
        });
        expect(matchTests(root, module, ['./**/*.check.js', '/tests/root.check.js'])).toEqual({
            files: ['tests/pkg/math.check.js', 'tests/root.check.js'],
            unmatched: [],
        });
        expect(matchTests(root, join(root, 'tests/pkg/x.stories.js'), '../root.check.js').files).toEqual([
            'tests/root.check.js',
        ]);
    });

    test('reports the paths and globs that match nothing', () => {
        expect(matchTests(root, module, ['./missing.check.js', './nothing/*.js'])).toEqual({
            files: [],
            unmatched: ['./missing.check.js', './nothing/*.js'],
        });
    });

    test('ignores what is not a string', () => {
        expect(matchTests(root, module, [42, './root.check.js'])).toEqual({
            files: ['tests/root.check.js'],
            unmatched: [],
        });
        expect(matchTests(root, module, undefined)).toEqual({ files: [], unmatched: [] });
    });
});

describe('collectTests', () => {
    test('reads the tests of the meta and of the stories, without the modules that have none', () => {
        expect(collectTests(root, ['/tests/math.stories.js', '/button.stories.js'])).toEqual({
            '/tests/math.stories.js': {
                files: ['tests/pkg/math.check.js'],
                unmatched: [],
                stories: {
                    Sum: { files: ['tests/root.check.js'], unmatched: ['./missing.check.js'] },
                    Outside: { files: ['tests/outside.js'], unmatched: [] },
                },
            },
        });
    });

    test('skips the modules that are missing', () => {
        expect(collectTests(root, ['/tests/missing.stories.js'])).toEqual({});
    });
});

describe('testsPlugin', () => {
    /** @type {ViteDevServer} */
    let server;
    /** @type {WebSocket} */
    let socket;
    /** @type {TestsSnapshot[]} */
    const snapshots = [];

    /**
     * The first snapshot, from now on, that passes the check.
     * @param {(snapshot: TestsSnapshot) => boolean} check
     * @returns {Promise<TestsSnapshot>}
     */
    const next = (check) =>
        new Promise((resolve) => {
            /** @param {MessageEvent} event */
            const listener = (event) => {
                const message = JSON.parse(String(event.data));
                if (message.type === 'custom' && message.event === SNAPSHOT_EVENT && check(message.data)) {
                    socket.removeEventListener('message', listener);
                    resolve(message.data);
                }
            };
            socket.addEventListener('message', listener);
        });
    /** @param {unknown} data */
    const send = (data) => socket.send(JSON.stringify({ type: 'custom', event: REQUEST_EVENT, data }));

    beforeAll(async () => {
        server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            cacheDir: join(tmpdir(), 'csf-tests-spec'),
            server: { port: 0 },
            plugins: plugins('vitest.config.js'),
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

    test('lists the test files of the stories', async () => {
        const answer = next(() => true);
        send({ type: 'init' });
        const snapshot = await answer;
        expect(snapshot.status).toBe('idle');
        expect(Object.values(snapshot.files)).toEqual([
            { file: 'tests/pkg/math.check.js', state: 'idle', tests: [] },
            { file: 'tests/root.check.js', state: 'idle', tests: [] },
            { file: 'tests/outside.js', state: 'idle', tests: [] },
        ]);
        expect(snapshot.modules['/tests/math.stories.js']?.stories.Sum?.unmatched).toEqual(['./missing.check.js']);
        expect(snapshot.modules['/tests/live.stories.js']).toEqual({
            files: [],
            unmatched: ['./live*.check.js'],
            stories: {},
        });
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

    test('reports the files that are not tests of the Vitest config', async () => {
        const done = next((snapshot) => snapshot.status === 'idle');
        send({ type: 'run', files: ['tests/outside.js', 'tests/root.check.js', 'tests/unknown.check.js'] });
        const snapshot = await done;
        expect(snapshot.files['tests/outside.js']).toMatchObject({ state: 'failed', tests: [] });
        expect(snapshot.files['tests/outside.js']?.error).toContain('Vitest config');
        expect(snapshot.files['tests/root.check.js']?.state).toBe('passed');
        // Not a file of the stories: not run, not listed.
        expect(snapshot.files['tests/unknown.check.js']).toBeUndefined();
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

            // A change of the `vitest` field of a stories module.
            const stories = join(root, 'tests/live.stories.js');
            const code = await readFile(stories, 'utf8');
            try {
                const changed = next(
                    (snapshot) =>
                        snapshot.modules['/tests/live.stories.js']?.stories.Story?.files[0] === 'tests/root.check.js'
                );
                await writeFile(
                    stories,
                    code.replace(
                        'export const Story = {};',
                        "export const Story = { vitest: '../tests/root.check.js' };"
                    )
                );
                await changed;
            } finally {
                await writeFile(stories, code);
            }
        } finally {
            await rm(testFile, { force: true });
            await rm(valueFile, { force: true });
        }
    }, 60000);
});

describe('testsPlugin, in middleware mode', () => {
    test('closes Vitest with the server', async () => {
        const httpServer = createHttpServer();
        const server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            cacheDir: join(tmpdir(), 'csf-tests-spec-middleware'),
            server: { middlewareMode: true, hmr: { server: httpServer } },
            plugins: plugins('vitest.close.config.js'),
        });
        httpServer.on('request', server.middlewares);
        await new Promise((resolve) => httpServer.listen(0, () => resolve(undefined)));
        const address = httpServer.address();
        const port = typeof address === 'object' ? address?.port : undefined;
        const socket = new WebSocket(`ws://localhost:${port}/?token=${server.config.webSocketToken}`, 'vite-hmr');
        await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
        try {
            const done = new Promise((resolve) => {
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
        expect(/** @type {{ __csfTestsClosed?: boolean }} */ (globalThis).__csfTestsClosed).toBe(true);
    }, 60000);
});

describe('testsPlugin, when Vitest fails to start', () => {
    /** @type {ViteDevServer} */
    let server;
    /** @type {WebSocket} */
    let socket;

    beforeAll(async () => {
        server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            cacheDir: join(tmpdir(), 'csf-tests-spec-missing'),
            server: { port: 0 },
            plugins: plugins('missing.config.js'),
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
        /** @type {Promise<TestsSnapshot>} */
        const done = new Promise((resolve) => {
            socket.addEventListener('message', (event) => {
                const message = JSON.parse(String(event.data));
                if (message.event === SNAPSHOT_EVENT && message.data.status === 'idle' && message.data.error) {
                    resolve(message.data);
                }
            });
        });
        /** @param {unknown} data */
        const send = (data) => socket.send(JSON.stringify({ type: 'custom', event: REQUEST_EVENT, data }));
        send({ type: 'run' });
        send({ type: 'cancel' });
        expect((await done).error).toBeTruthy();
        // The cancel of the failed start must not leave an unhandled rejection, which fails this run of the tests.
        send({ type: 'cancel' });
        await new Promise((resolve) => setTimeout(resolve, 100));
    }, 60000);
});
