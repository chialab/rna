import { existsSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import picomatch from 'picomatch';
import { globSync } from 'tinyglobby';
import { normalizePath, type Plugin, type ResolvedConfig } from 'vite';
import type { Reporter, TestCase, TestModule, Vitest } from 'vitest/node';
import {
    emptySnapshot,
    REQUEST_EVENT,
    SNAPSHOT_EVENT,
    type TestCaseReport,
    type TestFileReport,
    type TestsRequest,
    type TestsSnapshot,
} from './core/tests.ts';

export interface TestsOptions {
    /** The test files listed before they are run: globs relative to the Vite root. */
    include: string[];
    /** The Vitest config, relative to the Vite root. Default: the one Vitest finds from the root. */
    config?: string;
    /** The Vitest projects to run (`unit`, …). Default: all of them. */
    projects?: string[];
    /** The browser of the browser mode, among the instances of the config (`chromium`, …). */
    browser?: string;
}

const STATES = { passed: 'passed', failed: 'failed', skipped: 'skipped', pending: 'idle' } as const;

/** The path of a file relative to the root, with `/` (on Windows too). */
const relativePath = (root: string, file: string): string => relative(root, file).replaceAll('\\', '/');

/** The directory of the closest `package.json` of a file, relative to the root (`''`: the root, or none). */
function packageOf(root: string, file: string): string {
    for (let directory = dirname(resolve(root, file)); ; directory = dirname(directory)) {
        const path = relativePath(root, directory);
        if (!path || path.startsWith('..')) {
            return '';
        }
        if (existsSync(resolve(directory, 'package.json'))) {
            return path;
        }
    }
}

/**
 * The tests panel: the Vitest runner of the dev server, for the shell, over the websocket of Vite. The shell asks to
 * list or run the files and gets the results as they come. Vitest is created on the first run, with its own server
 * (and, in browser mode, its own browser).
 */
export default function testsPlugin(options: TestsOptions): Plugin {
    // The close of the Vitest of each server (a restart configures a new server before the old one closes).
    const closers = new WeakMap<ResolvedConfig, () => Promise<void>>();

    return {
        name: 'workbench-tests',
        apply: 'serve',

        // `server.close()` awaits this hook, in middleware mode too, and so does a restart: Vitest closes its server,
        // its pool and its browser before the process exits.
        async buildEnd() {
            await closers.get(this.environment.getTopLevelConfig())?.();
        },

        configureServer(server) {
            const root = server.config.root;
            const snapshot: TestsSnapshot = emptySnapshot();
            let vitest: Promise<Vitest> | undefined;
            let sendTimer: ReturnType<typeof setTimeout> | undefined;

            const send = () => {
                clearTimeout(sendTimer);
                sendTimer = undefined;
                server.ws.send(SNAPSHOT_EVENT, snapshot);
            };
            // The cases arrive in bursts: one message for each burst.
            const sendSoon = () => {
                sendTimer ??= setTimeout(send, 80);
            };

            const reportOf = (file: string): TestFileReport => {
                snapshot.files[file] ??= { file, package: packageOf(root, file), state: 'idle', tests: [] };
                return snapshot.files[file];
            };

            // The test files among the changed ones, without globbing them all again: the negated globs are ignored.
            const isTest = picomatch(
                options.include.filter((glob) => !glob.startsWith('!')),
                { ignore: options.include.filter((glob) => glob.startsWith('!')).map((glob) => glob.slice(1)) }
            );
            const list = () => {
                for (const file of globSync(options.include, { cwd: root })) {
                    reportOf(file);
                }
            };

            const fileOf = (module: TestModule): TestFileReport => reportOf(relativePath(root, module.moduleId));
            /** A test file whose run starts. */
            const start = (moduleId: string) =>
                Object.assign(reportOf(relativePath(root, moduleId)), { state: 'running', tests: [], error: undefined });

            const caseOf = (test: TestCase): TestCaseReport => {
                const result = test.result();
                return {
                    name: test.fullName,
                    state: STATES[result.state] ?? 'idle',
                    duration: test.diagnostic()?.duration,
                    error: result.state === 'failed' ? result.errors?.[0]?.message : undefined,
                };
            };

            const reporter: Reporter = {
                onTestModuleStart(module) {
                    start(module.moduleId);
                    sendSoon();
                },
                onTestCaseResult(test) {
                    const file = fileOf(test.module);
                    const report = caseOf(test);
                    file.tests = [...file.tests.filter((item) => item.name !== report.name), report];
                    sendSoon();
                },
                onTestModuleEnd(module) {
                    const file = fileOf(module);
                    file.tests = [...module.children.allTests()].map(caseOf);
                    file.duration = module.diagnostic().duration;
                    file.error = module.errors()[0]?.message;
                    file.state =
                        file.error || file.tests.some((test) => test.state === 'failed')
                            ? 'failed'
                            : module.state() === 'skipped'
                              ? 'skipped'
                              : 'passed';
                    sendSoon();
                },
                onTestRunEnd(_modules, errors) {
                    snapshot.error = errors[0]?.message;
                },
            };

            const create = (): Promise<Vitest> => {
                vitest ??= (async () => {
                    const { createVitest } = await import('vitest/node');
                    return createVitest(
                        'test',
                        {
                            watch: false,
                            root,
                            config: options.config ? resolve(root, options.config) : undefined,
                            reporters: [reporter],
                            ...(options.projects ? { project: options.projects } : {}),
                            ...(options.browser ? { browser: { name: options.browser } } : {}),
                        } as never,
                        // Vitest has its own server: it must not take the port or the hot updates of this one.
                        { server: { hmr: false, ws: false } } as never
                    );
                })();
                return vitest;
            };

            const run = async (files?: string[]) => {
                if (snapshot.status !== 'idle') {
                    return;
                }
                snapshot.error = undefined;
                snapshot.status = 'starting';
                send();
                try {
                    const instance = await create();
                    const specs = await instance.globTestSpecifications(files?.map((file) => resolve(root, file)));
                    for (const spec of specs) {
                        start(spec.moduleId);
                    }
                    snapshot.status = 'running';
                    send();
                    await instance.runTestSpecifications(specs, !files);
                } catch (error) {
                    snapshot.error = error instanceof Error ? error.message : String(error);
                    // Start from scratch next time: a failed start (a browser that is not installed…) stays failed.
                    const failed = vitest;
                    vitest = undefined;
                    void failed?.then((instance) => instance.close()).catch(() => undefined);
                } finally {
                    snapshot.status = 'idle';
                    for (const file of Object.values(snapshot.files)) {
                        if (file.state === 'running') {
                            file.state = 'idle';
                        }
                    }
                    send();
                }
            };

            server.ws.on(REQUEST_EVENT, (request: TestsRequest, client) => {
                if (request.type === 'init') {
                    list();
                    client.send(SNAPSHOT_EVENT, snapshot);
                } else if (request.type === 'run') {
                    list();
                    void run(request.files);
                } else if (request.type === 'cancel') {
                    // A Vitest that failed to start has nothing to cancel: the run reports its error.
                    void vitest?.then((instance) => instance.cancelCurrentRun('keyboard-input')).catch(() => undefined);
                }
            });

            // Vitest runs without its own watcher (`watch: false`): the changes reach it from the watcher of this server,
            // or a new run would get the modules and the list of test files of the first one.
            const invalidate = (file: string) => {
                void vitest?.then((instance) => instance.invalidateFile(normalizePath(file))).catch(() => undefined);
            };
            // A test file that is added or removed changes the files that Vitest globs, and the ones of the panel.
            const refresh = (file: string) => {
                invalidate(file);
                void vitest?.then((instance) => instance.clearSpecificationsCache()).catch(() => undefined);
                const path = relativePath(root, file);
                if (!existsSync(file)) {
                    if (path in snapshot.files) {
                        delete snapshot.files[path];
                        sendSoon();
                    }
                } else if (isTest(path) && !(path in snapshot.files)) {
                    reportOf(path);
                    sendSoon();
                }
            };
            server.watcher.on('change', invalidate);
            server.watcher.on('add', refresh);
            server.watcher.on('unlink', refresh);

            closers.set(server.config, async () => {
                const instance = vitest;
                vitest = undefined;
                await instance?.then((item) => item.close()).catch(() => undefined);
            });
        },
    };
}
