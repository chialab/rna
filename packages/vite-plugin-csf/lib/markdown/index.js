import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { globSync } from 'tinyglobby';
import { createBuilder, createRunnableDevEnvironment, createServerModuleRunner, normalizePath } from 'vite';
import { literal } from '../plugin.js';
import mdxPlugin from './compile.js';
import { withPageGlobals } from './custom-elements.js';
import remarkDocs from './remark-docs.js';

/**
 * @import { ModuleRunner } from 'vite/module-runner'
 * @import { BuildEnvironment, Plugin, RunnableDevEnvironment, ViteBuilder } from 'vite'
 */

export { remarkDocs };

/**
 * @typedef {Object} MarkdownOptions
 * @property {string[] | Record<string, string>} input The MDX pages: globs relative to the Vite root, or entries by name
 * (`{ README: 'src/my-button.mdx' }`), like the entries of a library build. A page is written to `<outDir>/<name>.md`;
 * the name of a page found by a glob is its path relative to the root, without the extension.
 * @property {string} [outDir] Where the build writes the markdown of the pages, relative to the Vite root. A file is
 * written only when its content changed. Without it nothing is written: the markdown is read through the `api` of the
 * plugin.
 * @property {string[]} [blocks] Modules the pages import the blocks from (`<Meta>`, `<Canvas>`, `<ArgTypes>`, …): in
 * the pages they are the markdown blocks of this package.
 * @property {string} [components] Module whose named exports replace or add markdown blocks: React components that
 * return markdown, like the ones of `@chialab/vite-plugin-csf/markdown/blocks`, which they can wrap. For example a
 * `Canvas` that writes a live story of the site that shows the pages (`<Story of="…" />`, with the id of
 * `storyOf(story)`), or a `CodeGroup` that keeps the `::: code-group` of VitePress.
 * @property {string[]} [noExternal] Packages bundled with the pages, because they need the plugins of the environment
 * (JSX, sub-imports, …). In dev, also the packages that a plugin of the environment replaces (`plugins`).
 * @property {Plugin[]} [plugins] More plugins of the markdown environment only.
 */

/**
 * @typedef {Object} MarkdownApi
 * @property {(files: string[]) => Promise<(string | undefined)[]>} render The markdown of the given MDX pages
 * (absolute paths), in the same order; `undefined` for a page that failed. In dev only the given pages are rendered,
 * when asked. In a build they all come from the bundle of the markdown environment, built by rolldown next to the
 * client: the promise waits for it.
 */

/** Name of the Vite environment that renders the MDX pages to markdown. */
export const MARKDOWN_ENVIRONMENT = 'markdown';

/** Name of the plugin that has the `api` (`MarkdownApi`), for the other plugins to find it. */
export const MARKDOWN_PLUGIN = 'vite-plugin-csf:markdown';

/** The blocks of the pages: the ones of this package, replaced or completed by the ones of the project. */
const BLOCKS_ID = 'virtual:csf-markdown/blocks';
/**
 * The modules of the other plugins the blocks read, and the ones in their place when the config does not have them:
 * the project annotations of `@chialab/vite-plugin-csf`, the elements of `@chialab/vite-plugin-cem`.
 * @type {Record<string, { id: string; code: string }>}
 */
const FALLBACKS = {
    'virtual:csf/project': {
        id: 'virtual:csf-markdown/no-project',
        code: 'export const project = {};\n',
    },
    'virtual:custom-elements': {
        id: 'virtual:csf-markdown/no-elements',
        code: 'export const keys = [];\nexport const load = async () => undefined;\n',
    },
};

/** The markdown blocks of the pages: the components they use without importing them, and the modules they import. */
const BLOCKS = normalizePath(fileURLToPath(new URL('./blocks.js', import.meta.url)));

/** This package is bundled with the pages: the components of the pages render with it. */
const NO_EXTERNAL = ['@chialab/vite-plugin-csf'];

/**
 * React renders the pages to markdown: it is a dependency of this package, not of the projects whose pages it renders.
 * The pages import its JSX runtime through `./react/` (see `compile.js`), where it resolves. In dev, the module runner
 * imports it with Node; in a build, it is external with its absolute file URL (`externalsPlugin`).
 */
const REACT = ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'];

/**
 * Logs of the build that are expected: the modules that replace packages may miss exports, and the bundle is not meant
 * for a browser.
 */
const QUIET = new Set(['SHIMMED_EXPORT', 'MODULE_LEVEL_DIRECTIVE', 'EVAL']);

/**
 * Only in the markdown environment.
 * @param {Plugin} plugin
 * @returns {Plugin}
 */
function markdownOnly(plugin) {
    return { ...plugin, applyToEnvironment: (environment) => environment.name === MARKDOWN_ENVIRONMENT };
}

/**
 * The pages of a build of the markdown environment, once written.
 * @returns {PromiseWithResolvers<Map<string, string>>}
 */
function pagesOfBuild() {
    /** @type {PromiseWithResolvers<Map<string, string>>} */
    const pages = Promise.withResolvers();
    // Nobody may be waiting (a build of the markdown alone): the error is reported by the build anyway.
    pages.promise.catch(() => undefined);
    return pages;
}

/**
 * In the build, the bundle is imported from a folder where the dependencies of the packages are not resolvable
 * (pnpm only links the dependencies a package declares): the external ones are imported by their absolute file URL.
 * @param {string[]} noExternal
 * @returns {Plugin}
 */
function externalsPlugin(noExternal) {
    return {
        name: 'csf-markdown-externals',
        apply: 'build',
        resolveId: {
            order: 'pre',
            filter: { id: /^[\w@]/ },
            async handler(id, importer, options) {
                if (noExternal.some((name) => id === name || id.startsWith(`${name}/`))) {
                    return null;
                }
                const resolved = await this.resolve(id, importer, { ...options, skipSelf: true });
                if (!resolved || resolved.external || !isAbsolute(resolved.id)) {
                    return resolved;
                }
                // Only the JavaScript modules: the others (styles, assets) are for Vite to load.
                // By their file URL: Node does not import an absolute path of Windows (`C:/…`).
                return resolved.id.includes('/node_modules/') && /\.[cm]?js$/.test(resolved.id)
                    ? { id: pathToFileURL(resolved.id).href, external: true }
                    : resolved;
            },
        },
    };
}

/**
 * The entries of the build, by name: the name of a page is the name of its markdown file.
 * @param {string} root
 * @param {MarkdownOptions['input']} input
 * @returns {Record<string, string>}
 */
function pagesOf(root, input) {
    if (!Array.isArray(input)) {
        return Object.fromEntries(Object.entries(input).map(([name, file]) => [name, resolve(root, file)]));
    }
    return Object.fromEntries(
        globSync(input, { cwd: root, absolute: true }).map((file) => [
            normalizePath(relative(root, file)).replace(/\.mdx$/, ''),
            file,
        ])
    );
}

/**
 * Write a file only when its content changed.
 * @param {string} file
 * @param {string} content
 * @returns {Promise<boolean>} Whether it was written.
 */
async function writeIfChanged(file, content) {
    if ((await readFile(file, 'utf8').catch(() => null)) === content) {
        return false;
    }
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
    return true;
}

/**
 * What `blocksModule` needs of the context of a plugin.
 * @typedef {Object} ModuleLoader
 * @property {(id: string) => Promise<{ id: string } | null>} resolve
 * @property {(options: { id: string }) => Promise<{ exports?: string[] | null }>} load
 */

/**
 * The blocks of the pages: the ones of this package, and the named exports of the module of the project in their place.
 * A named export takes precedence over the same name of an `export *`.
 * @param {ModuleLoader} context
 * @param {string | undefined} components
 * @returns {Promise<string>}
 */
async function blocksModule(context, components) {
    const base = `export * from ${literal(BLOCKS)};`;
    if (!components) {
        return base;
    }
    const resolved = await context.resolve(components);
    if (!resolved) {
        throw new Error(`Cannot resolve the markdown blocks: ${components}`);
    }
    const info = await context.load({ id: resolved.id });
    const names = (info.exports ?? []).filter((name) => name !== 'default');
    return `${base}\nexport { ${names.join(', ')} } from ${literal(resolved.id)};`;
}

/**
 * The blocks of the pages, and the modules of the other plugins they read when the config does not have them: without
 * `@chialab/vite-plugin-csf` (and its `project`) `<Canvas>` writes no source, without `@chialab/vite-plugin-cem` (and
 * its `sources`) `<ArgTypes>` writes nothing.
 * @param {MarkdownOptions} options
 * @returns {Plugin}
 */
function virtualPlugin(options) {
    const fallbackIds = new Map(Object.values(FALLBACKS).map(({ id, code }) => [`\0${id}`, code]));
    return {
        name: 'csf-markdown-virtual',
        resolveId: {
            filter: { id: /^virtual:(csf-markdown\/|csf\/project$|custom-elements$)/ },
            async handler(id, importer, resolveOptions) {
                const fallback = FALLBACKS[id];
                if (!fallback) {
                    return `\0${id}`;
                }
                // The module of the plugin, when the config has it.
                return (await this.resolve(id, importer, { ...resolveOptions, skipSelf: true })) ?? `\0${fallback.id}`;
            },
        },
        load: {
            filter: { id: /^\0virtual:csf-markdown\// },
            handler(id) {
                if (id === `\0${BLOCKS_ID}`) {
                    return blocksModule(this, options.components);
                }
                return fallbackIds.get(id) ?? null;
            },
        },
    };
}

/**
 * The MDX docs of the stories as static markdown (READMEs, `llms.txt`, a markdown copy of the docs), rendered by the
 * `markdown` environment of Vite: the pages are compiled with the markdown blocks of this package (`<Meta>`,
 * `<Canvas>`, `<ArgTypes>`, code groups, alerts, …) and executed in Node. `<Canvas>` writes the source of a story with
 * the adapter of the project annotations of `@chialab/vite-plugin-csf`, `<ArgTypes>` the API of an element from the
 * analysis of `@chialab/vite-plugin-cem` (with `sources`), when the config has them.
 * - In a build, the pages are the entries of the environment (`input`), built by rolldown: `vite build` builds it
 *   with the client, in parallel. The bundle is imported once written, and the markdown of every page is written to
 *   `outDir` (when given) and given to the `api`.
 * - In dev, a page is executed by the module runner of the environment only when the `api` asks for its markdown.
 * The other plugins of the config apply to this environment too: keep the ones meant for the browser out of it.
 * @param {MarkdownOptions} options
 * @returns {{ plugins: Plugin[]; api: MarkdownApi }}
 */
export default function markdownPlugin(options) {
    const noExternal = [...NO_EXTERNAL, ...(options.noExternal ?? [])];
    /** @type {'serve' | 'build'} */
    let command = 'serve';
    /** @type {string | undefined} */
    let outDir;
    /** @type {RunnableDevEnvironment | undefined} */
    let environment;
    /** The module runner of the pages, once a page was asked. */
    /** @type {ModuleRunner | undefined} */
    let runner;
    let built = pagesOfBuild();
    let settled = false;
    /** The builder of the app (`builder.buildApp()`), that can build the markdown environment when it is needed. */
    /** @type {ViteBuilder | undefined} */
    let appBuilder;
    /** Whether a build of the markdown environment started: the pages of the build are coming. */
    let started = false;

    /**
     * Build the markdown environment, once.
     * @param {ViteBuilder} builder
     * @param {BuildEnvironment} markdownEnvironment
     * @returns {Promise<unknown>}
     */
    const startBuild = (builder, markdownEnvironment) => {
        started = true;
        return builder.build(markdownEnvironment).catch((error) => {
            // An error before the hooks of the build (`buildEnd` rejects the pages of the others).
            if (!settled) {
                settled = true;
                built.reject(error);
            }
        });
    };

    /** @type {MarkdownApi} */
    const api = {
        async render(files) {
            if (command === 'build') {
                if (!started) {
                    // The app is built without the markdown environment (a `buildApp` of the project, or only some
                    // environments built): build it now, or the pages would never come.
                    const markdownEnvironment = appBuilder?.environments[MARKDOWN_ENVIRONMENT];
                    if (!appBuilder || !markdownEnvironment) {
                        throw new Error(
                            `The markdown of the pages needs a build of the \`${MARKDOWN_ENVIRONMENT}\` environment: build it with the others (\`builder.buildApp()\`, or \`builder.build(builder.environments.${MARKDOWN_ENVIRONMENT})\`).`
                        );
                    }
                    startBuild(appBuilder, markdownEnvironment);
                }
                const pages = await built.promise;
                return files.map((file) => pages.get(normalizePath(file)));
            }
            if (!environment) {
                throw new Error('The markdown environment is not running.');
            }
            runner ??= environment.runner;
            const pageRunner = runner;
            return Promise.all(
                files.map(async (file) => {
                    try {
                        return String((await pageRunner.import(file)).default);
                    } catch (error) {
                        console.warn(`[csf-markdown] Unable to render ${file} to markdown:`, error);
                    }
                })
            );
        },
    };

    /** @type {Plugin<MarkdownApi>} */
    const coordinator = {
        name: MARKDOWN_PLUGIN,

        api,

        // One instance (and one `api`) for every environment, also when they do not share their config.
        sharedDuringBuild: true,

        config(config, env) {
            const viteRoot = resolve(config.root ?? process.cwd());
            // The entries of the build; in dev the pages are imported when asked.
            const input = env.command === 'build' ? pagesOf(viteRoot, options.input) : {};
            return {
                environments: {
                    [MARKDOWN_ENVIRONMENT]: {
                        consumer: 'server',
                        // In a build, `externalsPlugin` chooses the external modules, and imports them by their absolute file URLs.
                        resolve: env.command === 'serve' ? { noExternal, external: REACT } : { noExternal: true },
                        optimizeDeps: { noDiscovery: true, include: [] },
                        dev: {
                            // Without HMR: a full reload would import again, at once, every page the runner ever
                            // rendered. A change invalidates the modules instead (`configureServer`), evaluated again
                            // when a page is asked.
                            createEnvironment: (name, environmentConfig) =>
                                createRunnableDevEnvironment(name, environmentConfig, {
                                    // The pages are evaluated with their globals, when the api asks for them.
                                    runner(runnableEnvironment, runnerOptions) {
                                        const runner = createServerModuleRunner(runnableEnvironment, runnerOptions);
                                        const load = runner.import.bind(runner);
                                        runner.import = (url) => withPageGlobals(() => load(url));
                                        return runner;
                                    },
                                    runnerOptions: { hmr: false },
                                }),
                        },
                        build: {
                            // The bundle of the pages, imported to read their markdown: not an output.
                            outDir: resolve(viteRoot, config.cacheDir ?? 'node_modules/.vite', 'csf-markdown'),
                            lib: false,
                            emptyOutDir: true,
                            copyPublicDir: false,
                            minify: false,
                            sourcemap: false,
                            reportCompressedSize: false,
                            rolldownOptions: {
                                input,
                                // Named after their content: Node imports a page once, and again only when it changed
                                // (watch mode), and the module of an identical build is the one it already has.
                                output: { entryFileNames: '[name]-[hash].js' },
                                // A module that replaces a package may not export all of it: like in dev, what is missing is undefined.
                                shimMissingExports: true,
                                onLog(level, log, handler) {
                                    if (!QUIET.has(log.code ?? '')) {
                                        handler(level, log);
                                    }
                                },
                            },
                        },
                    },
                },
                builder: {
                    // By default, one config for every environment: the plugins (and what they computed) are shared.
                    // The project can choose otherwise: this plugin is shared anyway (`sharedDuringBuild`).
                    sharedConfigBuild: config.builder?.sharedConfigBuild ?? true,
                },
            };
        },

        configResolved(config) {
            command = config.command;
            outDir = options.outDir ? resolve(config.root, options.outDir) : undefined;
        },

        configureServer(server) {
            environment = /** @type {RunnableDevEnvironment} */ (server.environments[MARKDOWN_ENVIRONMENT]);
            /**
             * The modules of a changed file and their importers, up to the pages, are evaluated again when asked.
             * @param {string} file
             */
            const invalidate = (file) => {
                const modules = runner?.evaluatedModules;
                if (!modules) {
                    return;
                }
                const stack = [...(modules.getModulesByFile(normalizePath(file)) ?? [])];
                const seen = new Set();
                for (let node = stack.pop(); node; node = stack.pop()) {
                    if (seen.has(node)) {
                        continue;
                    }
                    seen.add(node);
                    modules.invalidateModule(node);
                    for (const id of node.importers) {
                        const importer = modules.getModuleById(id);
                        if (importer) {
                            stack.push(importer);
                        }
                    }
                }
            };
            server.watcher.on('change', invalidate);
            server.watcher.on('unlink', invalidate);
        },

        buildApp: {
            // After the `buildApp` of the project, if any.
            order: 'post',
            async handler(builder) {
                const environments = Object.values(builder.environments);
                const markdownEnvironment = builder.environments[MARKDOWN_ENVIRONMENT];
                if (!markdownEnvironment || environments.some((env) => env.isBuilt)) {
                    // The project built its environments: the markdown one with them, or when its pages were asked.
                    return;
                }
                // Nothing built: like Vite, every environment, but in parallel, since the others wait for the pages.
                await Promise.all(
                    environments.map((env) =>
                        env === markdownEnvironment ? startBuild(builder, env) : builder.build(env)
                    )
                );
            },
        },

        buildStart() {
            if (this.environment.name === MARKDOWN_ENVIRONMENT) {
                started = true;
                // A new build (watch mode): the pages of the previous one are stale.
                if (settled) {
                    built = pagesOfBuild();
                    settled = false;
                }
            }
        },

        watchChange() {
            // A change that rebuilds the markdown environment (watch mode): the pages of the previous build are stale,
            // also for the environments that rebuild before it starts.
            if (this.environment.name === MARKDOWN_ENVIRONMENT && settled) {
                built = pagesOfBuild();
                settled = false;
            }
        },

        buildEnd(error) {
            if (error && this.environment.name === MARKDOWN_ENVIRONMENT) {
                settled = true;
                built.reject(error);
            }
        },

        async writeBundle(_, bundle) {
            if (this.environment.name !== MARKDOWN_ENVIRONMENT) {
                return;
            }
            try {
                const { config } = this.environment;
                const bundleDir = resolve(config.root, config.build.outDir);
                /** @type {Map<string, string>} */
                const pages = new Map();
                /** @type {string[]} */
                const written = [];
                for (const chunk of Object.values(bundle)) {
                    if (chunk.type !== 'chunk' || !chunk.isEntry || !chunk.facadeModuleId) {
                        continue;
                    }
                    const url = pathToFileURL(resolve(bundleDir, chunk.fileName)).href;
                    try {
                        const markdown = String((await withPageGlobals(() => import(url))).default);
                        pages.set(normalizePath(chunk.facadeModuleId), markdown);
                        if (outDir) {
                            const file = resolve(outDir, `${chunk.name}.md`);
                            if (await writeIfChanged(file, markdown)) {
                                written.push(normalizePath(relative(config.root, file)));
                            }
                        }
                    } catch (error) {
                        this.warn(`Unable to render ${chunk.facadeModuleId} to markdown: ${error}`);
                    }
                }
                if (written.length) {
                    this.info(`Updated ${written.join(', ')}`);
                }
                built.resolve(pages);
            } catch (error) {
                built.reject(error);
                throw error;
            } finally {
                settled = true;
            }
        },
    };

    /** @type {Plugin} */
    const builderPlugin = {
        name: `${MARKDOWN_PLUGIN}:builder`,
        buildApp: {
            // Before the `buildApp` of the project: the pages may be asked while it runs.
            order: 'pre',
            async handler(builder) {
                appBuilder = builder;
            },
        },
    };

    return {
        api,
        plugins: [
            coordinator,
            builderPlugin,
            ...[
                externalsPlugin(noExternal),
                virtualPlugin(options),
                mdxPlugin(BLOCKS_ID, options.blocks),
                ...(options.plugins ?? []),
            ].map(markdownOnly),
        ],
    };
}

/**
 * @typedef {Omit<MarkdownOptions, 'outDir'> & { root?: string }} RenderPagesOptions
 */

/**
 * The markdown of the MDX pages, without writing them: a build of the markdown environment alone, outside of the build
 * of a site. For a site that asks for its pages at once (the dynamic routes of VitePress). The other plugins the blocks
 * read (`@chialab/vite-plugin-csf`, `@chialab/vite-plugin-cem`) go in `plugins`.
 * @param {RenderPagesOptions} options
 * @returns {Promise<Map<string, string>>} The markdown by the absolute path of the page; a page that failed is missing.
 */
export async function renderPages({ root = process.cwd(), ...options }) {
    const markdown = markdownPlugin(options);
    // A build sets `NODE_ENV` to `production` when it is not set: a dev server of the same process (the one of
    // VitePress, whose dynamic routes call this) would then run as a production one.
    const nodeEnv = process.env.NODE_ENV;
    try {
        const builder = await createBuilder({
            root,
            configFile: false,
            publicDir: false,
            logLevel: 'warn',
            plugins: markdown.plugins,
        });
        await builder.build(/** @type {BuildEnvironment} */ (builder.environments[MARKDOWN_ENVIRONMENT]));
    } finally {
        if (nodeEnv === undefined) {
            delete process.env.NODE_ENV;
        } else {
            process.env.NODE_ENV = nodeEnv;
        }
    }
    const files = Object.values(pagesOf(resolve(root), options.input));
    const pages = await markdown.api.render(files);
    /** @type {Map<string, string>} */
    const result = new Map();
    files.forEach((file, index) => {
        const page = pages[index];
        if (page !== undefined) {
            result.set(normalizePath(file), page);
        }
    });
    return result;
}
