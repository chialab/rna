import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { globSync } from 'tinyglobby';
import { normalizePath } from 'vite';
import { parseCsf } from '../indexer.js';
import { emptySnapshot, REQUEST_EVENT, SNAPSHOT_EVENT } from './protocol.js';

/**
 * @import { Plugin, ResolvedConfig } from 'vite'
 * @import { Reporter, TestCase, TestModule, Vitest } from 'vitest/node'
 * @import { ModuleTests, TestCaseReport, TestFileReport, TestsDeclaration, TestsRequest, TestsSnapshot } from './protocol.js'
 */

/**
 * @typedef {Object} TestsOptions
 * @property {string} [config] The Vitest config, relative to the Vite root. Default: the one Vitest finds from the root.
 * @property {string[]} [projects] The Vitest projects to run (`unit`, …). Default: all of them.
 * @property {string} [browser] The browser of the browser mode, among the instances of the config (`chromium`, …).
 */

/** @type {Record<string, TestCaseReport['state']>} */
const STATES = { passed: 'passed', failed: 'failed', skipped: 'skipped', pending: 'idle' };

/**
 * A path relative to the root, with forward slashes.
 * @param {string} root
 * @param {string} file
 */
const relativeTo = (root, file) => relative(root, file).replaceAll('\\', '/');

/**
 * The files of the `vitest` field of a stories module (of its meta or of a story): paths or globs, relative to the
 * module, or to the root when they start with `/`. Not a string or an array of strings: no file.
 * @param {string} root
 * @param {string} module
 * @param {unknown} value
 * @returns {TestsDeclaration}
 */
export function matchTests(root, module, value) {
    const patterns = /** @type {string[]} */ (
        (Array.isArray(value) ? value : [value]).filter((item) => typeof item === 'string')
    );
    /** @type {Set<string>} */
    const files = new Set();
    /** @type {string[]} */
    const unmatched = [];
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
 * @param {string} root
 * @param {string[]} importPaths
 * @returns {Record<string, ModuleTests>}
 */
export function collectTests(root, importPaths) {
    /** @type {Record<string, ModuleTests>} */
    const modules = {};
    for (const importPath of importPaths) {
        const file = resolve(root, importPath.slice(1));
        /** @type {ReturnType<typeof parseCsf>} */
        let parsed;
        try {
            parsed = parseCsf(file, readFileSync(file, 'utf8'));
        } catch {
            // A module that is removed or has a syntax error: the index of the stories reports it.
            continue;
        }
        if (!parsed) {
            continue;
        }
        /** @type {Record<string, TestsDeclaration>} */
        const stories = {};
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

/** Name of the plugin of the tests. */
export const TESTS_PLUGIN = 'vite-plugin-csf:tests';

/**
 * The Vitest runner of the dev server, for the page of a viewer, over the websocket of Vite (`./tests/protocol`). The
 * test files are the ones of the `vitest` field of the stories (and of their meta). The page asks to list or run them
 * and gets the results as they come. Vitest is created on the first run, with its own server (and, in browser mode,
 * its own browser).
 * @param {TestsOptions} options
 * @param {(config: ResolvedConfig) => string[]} importPathsOf The import paths of the stories modules, read again
 * every time the tests are listed.
 * @returns {Plugin}
 */
export default function testsPlugin(options, importPathsOf) {
    /**
     * The close of the Vitest of each server (a restart configures a new server before the old one closes).
     * @type {WeakMap<ResolvedConfig, () => Promise<void>>}
     */
    const closers = new WeakMap();

    return {
        name: TESTS_PLUGIN,
        apply: 'serve',

        // `server.close()` awaits this hook, in middleware mode too, and so does a restart: Vitest closes its server,
        // its pool and its browser before the process exits.
        async buildEnd() {
            await closers.get(this.environment.getTopLevelConfig())?.();
        },

        configureServer(server) {
            const root = server.config.root;
            const snapshot = emptySnapshot();
            /**
             * The paths and globs that matched no file, already reported.
             * @type {Set<string>}
             */
            const warned = new Set();
            /** @type {Set<string>} */
            let stories = new Set();
            /** @type {Promise<Vitest> | undefined} */
            let vitest;
            /** @type {ReturnType<typeof setTimeout> | undefined} */
            let sendTimer;
            /** @type {ReturnType<typeof setTimeout> | undefined} */
            let listTimer;

            const send = () => {
                clearTimeout(sendTimer);
                sendTimer = undefined;
                server.ws.send(SNAPSHOT_EVENT, snapshot);
            };
            // The cases arrive in bursts: one message for each burst.
            const sendSoon = () => {
                sendTimer ??= setTimeout(send, 80);
            };

            /**
             * @param {string} file
             * @returns {TestFileReport}
             */
            const reportOf = (file) => {
                snapshot.files[file] ??= { file, state: 'idle', tests: [] };
                return snapshot.files[file];
            };

            /**
             * Read the tests of the stories again. Returns whether they changed.
             * @returns {boolean}
             */
            const list = () => {
                const importPaths = importPathsOf(server.config);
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
                            server.config.logger.warn(`[csf] ${importPath}: no test file matches "${pattern}".`);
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

            /** @param {TestModule} module */
            const fileOf = (module) => reportOf(relativeTo(root, module.moduleId));

            /**
             * @param {TestCase} test
             * @returns {TestCaseReport}
             */
            const caseOf = (test) => {
                const result = test.result();
                return {
                    name: test.fullName,
                    state: STATES[result.state] ?? 'idle',
                    duration: test.diagnostic()?.duration,
                    error: result.state === 'failed' ? result.errors?.[0]?.message : undefined,
                };
            };

            /** @type {Reporter} */
            const reporter = {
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

            /** @returns {Promise<Vitest>} */
            const create = () => {
                vitest ??= (async () => {
                    const { createVitest } = await import('vitest/node');
                    return createVitest(
                        'test',
                        /** @type {never} */ ({
                            watch: false,
                            root,
                            config: options.config ? resolve(root, options.config) : undefined,
                            reporters: [reporter],
                            ...(options.projects ? { project: options.projects } : {}),
                            ...(options.browser ? { browser: { name: options.browser } } : {}),
                        }),
                        // Vitest has its own server: it must not take the port or the hot updates of this one.
                        /** @type {never} */ ({ server: { hmr: false, ws: false } })
                    );
                })();
                return vitest;
            };

            /** @param {string[]} [requested] */
            const run = async (requested) => {
                if (snapshot.status !== 'idle') {
                    return;
                }
                // Only the test files of the stories: the page does not show the others.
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

            server.ws.on(REQUEST_EVENT, (/** @type {TestsRequest} */ request, client) => {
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

            // Vitest runs without its own watcher (`watch: false`): the changes reach it from the watcher of this
            // server, or a new run would get the modules and the list of test files of the first one.
            /** @param {string} file */
            const invalidate = (file) => {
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
            /** @param {string} file */
            const refresh = (file) => {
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
