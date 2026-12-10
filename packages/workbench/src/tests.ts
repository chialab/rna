import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { CSF_PLUGIN, type CsfApi, parseCsf } from '@chialab/vite-plugin-csf/vite';
import { globSync } from 'tinyglobby';
import { normalizePath, type Plugin, type ResolvedConfig } from 'vite';
import type { Reporter, TestCase, TestModule, Vitest } from 'vitest/node';
import {
    emptySnapshot,
    type ModuleTests,
    REQUEST_EVENT,
    SNAPSHOT_EVENT,
    type TestCaseReport,
    type TestFileReport,
    type TestsDeclaration,
    type TestsRequest,
    type TestsSnapshot,
} from './core/tests.ts';

export interface TestsOptions {
    /** The Vitest config, relative to the Vite root. Default: the one Vitest finds from the root. */
    config?: string;
    /** The Vitest projects to run (`unit`, …). Default: all of them. */
    projects?: string[];
    /** The browser of the browser mode, among the instances of the config (`chromium`, …). */
    browser?: string;
}

const STATES = { passed: 'passed', failed: 'failed', skipped: 'skipped', pending: 'idle' } as const;

/** A path relative to the root, with forward slashes. */
const relativeTo = (root: string, file: string): string => relative(root, file).replaceAll('\\', '/');

/**
 * The files of the `vitest` field of a stories module (of its meta or of a story): paths or globs, relative to the
 * module, or to the root when they start with `/`. Not a string or an array of strings: no file.
 */
export function matchTests(root: string, module: string, value: unknown): TestsDeclaration {
    const patterns = (Array.isArray(value) ? value : [value]).filter(
        (item): item is string => typeof item === 'string'
    );
    const files = new Set<string>();
    const unmatched: string[] = [];
    for (const pattern of patterns) {
        const fromRoot = pattern.startsWith('/');
        const matches = globSync(fromRoot ? pattern.slice(1) : pattern, {
            cwd: fromRoot ? root : dirname(module),
            absolute: true,
            ignore: ['**/node_modules/**'],
        });
        if (!matches.length) {
            unmatched.push(pattern);
        }
        for (const match of matches.sort()) {
            files.add(relativeTo(root, match));
        }
    }
    return { files: [...files], unmatched };
}

/**
 * The test files of the stories modules, by import path: the ones of the `vitest` field of their meta and of their
 * stories, read without running the modules. The modules without tests are left out.
 */
export function collectTests(root: string, importPaths: string[]): Record<string, ModuleTests> {
    const modules: Record<string, ModuleTests> = {};
    for (const importPath of importPaths) {
        const file = resolve(root, importPath.slice(1));
        let parsed: ReturnType<typeof parseCsf>;
        try {
            parsed = parseCsf(file, readFileSync(file, 'utf8'));
        } catch {
            // A module that is removed or has a syntax error: the index of the stories reports it.
            continue;
        }
        if (!parsed) {
            continue;
        }
        const stories: Record<string, TestsDeclaration> = {};
        for (const story of parsed.stories) {
            if (story.fields.vitest !== undefined) {
                stories[story.exportName] = matchTests(root, file, story.fields.vitest);
            }
        }
        if (parsed.fields.vitest !== undefined || Object.keys(stories).length) {
            modules[importPath] = { ...matchTests(root, file, parsed.fields.vitest), stories };
        }
    }
    return modules;
}

/**
 * The tests panel: the Vitest runner of the dev server, for the shell, over the websocket of Vite. The test files are the
 * ones of the `vitest` field of the stories (and of their meta), read from the stories modules of `vite-plugin-csf`. The
 * shell asks to list or run them and gets the results as they come. Vitest is created on the first run, with its own
 * server (and, in browser mode, its own browser).
 */
export default function testsPlugin(options: TestsOptions = {}): Plugin {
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
            const csf = server.config.plugins.find((plugin) => plugin.name === CSF_PLUGIN)?.api as CsfApi | undefined;
            if (!csf) {
                server.config.logger.warn('[workbench] The tests panel needs the stories of `vite-plugin-csf`.');
            }
            const snapshot: TestsSnapshot = emptySnapshot();
            /** The paths and globs that matched no file, already reported. */
            const warned = new Set<string>();
            let stories = new Set<string>();
            let vitest: Promise<Vitest> | undefined;
            let sendTimer: ReturnType<typeof setTimeout> | undefined;
            let listTimer: ReturnType<typeof setTimeout> | undefined;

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
                snapshot.files[file] ??= { file, state: 'idle', tests: [] };
                return snapshot.files[file];
            };

            /** Read the tests of the stories again. Returns whether they changed. */
            const list = (): boolean => {
                const { importPaths = [] } = csf?.index() ?? {};
                stories = new Set(importPaths);
                const modules = collectTests(root, importPaths);
                const declarations = Object.entries(modules).flatMap(([importPath, module]) => [
                    { importPath, ...module },
                    ...Object.entries(module.stories).map(([name, story]) => ({
                        importPath: `${importPath}#${name}`,
                        ...story,
                    })),
                ]);
                for (const { importPath, unmatched } of declarations) {
                    for (const pattern of unmatched) {
                        const key = `${importPath} ${pattern}`;
                        if (!warned.has(key)) {
                            warned.add(key);
                            server.config.logger.warn(`[workbench] ${importPath}: no test file matches "${pattern}".`);
                        }
                    }
                }
                const files = new Set(declarations.flatMap((item) => item.files));
                const changed =
                    JSON.stringify(modules) !== JSON.stringify(snapshot.modules) ||
                    files.size !== Object.keys(snapshot.files).length ||
                    [...files].some((file) => !(file in snapshot.files));
                snapshot.modules = modules;
                for (const file of Object.keys(snapshot.files)) {
                    if (!files.has(file)) {
                        delete snapshot.files[file];
                    }
                }
                for (const file of files) {
                    reportOf(file);
                }
                return changed;
            };
            // The changes come in bursts too (a save, a checkout): the stories are read once for each burst.
            const listSoon = () => {
                listTimer ??= setTimeout(() => {
                    listTimer = undefined;
                    if (list()) {
                        sendSoon();
                    }
                }, 80);
            };

            const fileOf = (module: TestModule): TestFileReport => reportOf(relativeTo(root, module.moduleId));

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
                    Object.assign(fileOf(module), { state: 'running', tests: [], error: undefined });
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

            const run = async (requested?: string[]) => {
                if (snapshot.status !== 'idle') {
                    return;
                }
                // Only the test files of the stories: the shell does not show the others.
                const files = (requested ?? Object.keys(snapshot.files)).filter((file) => file in snapshot.files);
                if (!files.length) {
                    return;
                }
                snapshot.error = undefined;
                snapshot.status = 'starting';
                send();
                try {
                    const instance = await create();
                    const specs = (await instance.globTestSpecifications(files.map((file) => resolve(root, file))))
                        // The filters of Vitest match the files that contain them: `a.test.ts` matches `a.test.ts.bak`.
                        .filter((spec) => files.includes(relativeTo(root, spec.moduleId)));
                    const found = new Set(specs.map((spec) => relativeTo(root, spec.moduleId)));
                    for (const file of files) {
                        Object.assign(
                            reportOf(file),
                            found.has(file)
                                ? { state: 'running', tests: [], error: undefined, duration: undefined }
                                : {
                                      state: 'failed',
                                      tests: [],
                                      duration: undefined,
                                      error: 'Not a test file of the Vitest config: check its `include` and its projects.',
                                  }
                        );
                    }
                    snapshot.status = 'running';
                    send();
                    if (specs.length) {
                        await instance.runTestSpecifications(specs, false);
                    }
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
            server.watcher.on('change', (file) => {
                invalidate(file);
                // A stories module: its `vitest` fields may have changed.
                if (stories.has(`/${relativeTo(root, file)}`)) {
                    listSoon();
                }
            });
            // A file that is added or removed changes the files that the globs match, and the ones that Vitest globs.
            const refresh = (file: string) => {
                invalidate(file);
                void vitest?.then((instance) => instance.clearSpecificationsCache()).catch(() => undefined);
                listSoon();
            };
            server.watcher.on('add', refresh);
            server.watcher.on('unlink', refresh);

            closers.set(server.config, async () => {
                clearTimeout(listTimer);
                clearTimeout(sendTimer);
                const instance = vitest;
                vitest = undefined;
                await instance?.then((item) => item.close()).catch(() => undefined);
            });
        },
    };
}
