import { statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { globSync } from 'tinyglobby';
import {
    createBuilder,
    createRunnableDevEnvironment,
    createServer,
    createServerModuleRunner,
    mergeConfig,
    normalizePath,
    parseAst,
} from 'vite';
import { literal } from '../plugin.js';
import mdxPlugin from './compile.js';
import { withPageGlobals } from './custom-elements.js';
import remarkDocs from './remark-docs.js';

/**
 * @import { ModuleRunner } from 'vite/module-runner'
 * @import { BuildEnvironment, InlineConfig, Plugin, RunnableDevEnvironment, UserConfig, ViteBuilder } from 'vite'
 */

export { remarkDocs };

/**
 * @typedef {Object} MarkdownOptions
 * @property {string[] | Record<string, string>} input The MDX pages: globs relative to the Vite root, or entries by name
 * (`{ README: 'src/my-button.mdx' }`), like the entries of a library build. The `api` gives their markdown, which the
 * plugin does not write: the name of a page found by a glob is its path relative to the root, without the extension.
 * @property {string[]} [blocks] Modules the pages import the blocks from (`<Meta>`, `<Canvas>`, `<ArgTypes>`, …): in
 * the pages they are the markdown blocks of this package.
 * @property {string} [components] Module whose named exports replace or add markdown blocks: React components that
 * return markdown, like the ones of `@chialab/vite-plugin-csf/markdown/blocks`, which they can wrap. For example a
 * `Canvas` that writes a live story of the site that shows the pages (`<Story of="…" />`, with the id of
 * `storyOf(story)`), or a `CodeGroup` that keeps the `::: code-group` of VitePress.
 * @property {Record<string, string | null>} [variants] Other sets of blocks, by name: every page is also rendered with
 * each of them, from the same build. A variant is a module like `components` (its named exports replace or add blocks
 * to the ones of this package), or `null` for the blocks of this package alone. For example the markdown of the pages
 * of a site (`components`) and a plain markdown copy of them (`{ plain: null }`). The blocks of a variant are
 * functions: the pages call them through the blocks of the build.
 * @property {string[]} [noExternal] In dev, the packages loaded by the environment instead of Node, because they need
 * its plugins (JSX, sub-imports, …) or a plugin of the environment replaces them (`plugins`). The packages of `blocks`
 * always are. A build bundles every package with the pages, but the modules of the others that the pages import
 * dynamically.
 * @property {Plugin[]} [plugins] More plugins of the markdown environment only.
 */

/**
 * @typedef {Object} MarkdownApi
 * @property {(files: string[], variant?: string) => Promise<(string | undefined)[]>} render The markdown of the given
 * MDX pages (absolute paths), in the same order; `undefined` for a page that failed. With `variant`, the markdown with
 * the blocks of that variant of the options. In dev only the given pages are rendered, when asked. In a build they all
 * come from the bundle of the markdown environment, built by rolldown next to the client: the promise waits for it.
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
 * imports it with Node; in a build, it is bundled with the pages, as every other package.
 */
const REACT = ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'];

/**
 * The package of a module imported by name (`@scope/name/sub` → `@scope/name`), `undefined` for a path.
 * @param {string} id
 */
const packageOf = (id) => id.match(/^(?:@[^/]+\/)?[^./][^/]*/)?.[0];

/**
 * Logs of the build that are expected: the modules that replace packages may miss exports, and the bundle is not meant
 * for a browser.
 */
const QUIET = new Set(['SHIMMED_EXPORT', 'MODULE_LEVEL_DIRECTIVE', 'EVAL']);

/**
 * The native addons (`.node`) are not bundled, which they cannot be: in a build, the bundle requires them by their
 * absolute path, which works from any folder and on Windows too (`require`, unlike `import`, takes a path).
 * @type {Plugin}
 */
const nativeAddonsPlugin = {
    name: `${MARKDOWN_PLUGIN}:native`,
    apply: 'build',
    // Before the resolution of Vite, which would load the addon as a module.
    enforce: 'pre',
    resolveId: {
        filter: { id: /\.node$/ },
        async handler(id, importer, options) {
            const resolved = await this.resolve(id, importer, { ...options, skipSelf: true });
            return resolved && !resolved.external ? { id: resolved.id, external: 'absolute' } : resolved;
        },
    },
};

/** The scripts that Node imports as they are. */
const SCRIPT = /\.[cm]?js$/;

/**
 * The package of a file of `node_modules` (`…/node_modules/@scope/name/file.js` → `@scope/name`).
 * @param {string} file
 */
const packageOfFile = (file) => file.match(/.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1];

/**
 * The modules of the packages that the pages import dynamically are left to Node, imported by their absolute URL, like
 * in dev, where the environment loads only the packages of `noExternal`: in the browser, they load what a component
 * needs to run (a worker, a renderer, the grammars of a language), that rendering to markdown never imports. The
 * bundle only has what the pages import as they are evaluated, and the build does not transform and bundle the rest.
 * @param {string[]} noExternal
 * @returns {Plugin}
 */
const dynamicPackagesPlugin = (noExternal) => ({
    name: `${MARKDOWN_PLUGIN}:dynamic`,
    apply: 'build',
    // Before the resolution of Vite, which would bundle the module.
    enforce: 'pre',
    async resolveId(id, importer, options) {
        if (options.kind !== 'dynamic-import' || !importer) {
            return null;
        }
        const resolved = await this.resolve(id, importer, { ...options, skipSelf: true });
        if (!resolved || resolved.external || !SCRIPT.test(resolved.id)) {
            return resolved;
        }
        const name = packageOfFile(normalizePath(resolved.id));
        if (!name || noExternal.includes(name)) {
            return resolved;
        }
        return { id: pathToFileURL(resolved.id).href, external: true };
    },
});

/**
 * Only in the markdown environment.
 * @param {Plugin} plugin
 * @returns {Plugin}
 */
function markdownOnly(plugin) {
    return { ...plugin, applyToEnvironment: (environment) => environment.name === MARKDOWN_ENVIRONMENT };
}

/**
 * The pages of a build of the markdown environment, once written: by variant (`''` for the default blocks), the
 * markdown by the absolute path of the page.
 * @typedef {Map<string, Map<string, string>>} BuiltPages
 */

/**
 * The pages of a build of the markdown environment, once written.
 * @returns {PromiseWithResolvers<BuiltPages>}
 */
function pagesOfBuild() {
    /** @type {PromiseWithResolvers<BuiltPages>} */
    const pages = Promise.withResolvers();
    // Nobody may be waiting (a build of the markdown alone): the error is reported by the build anyway.
    pages.promise.catch(() => undefined);
    return pages;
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
 * What `blocksModule` needs of the context of a plugin.
 * @typedef {Object} ModuleLoader
 * @property {(id: string) => Promise<{ id: string } | null>} resolve
 * @property {(options: { id: string }) => Promise<{ exports?: string[] | null }>} load
 */

/**
 * The named exports of a module of blocks, but `default`.
 * @param {ModuleLoader} context
 * @param {string} module
 * @returns {Promise<{ id: string; names: string[] }>}
 */
async function exportsOf(context, module) {
    const resolved = await context.resolve(module);
    if (!resolved) {
        throw new Error(`Cannot resolve the markdown blocks: ${module}`);
    }
    const info = await context.load({ id: resolved.id });
    /** @type {string[]} */
    let names;
    try {
        names = info.exports ?? [];
    } catch {
        // The dev server of Vite does not know the exports of a module: they are read from its source.
        names = sourceExports(await readFile(resolved.id.split('?')[0], 'utf-8'), resolved.id);
    }
    return { id: resolved.id, names: names.filter((name) => name !== 'default') };
}

/**
 * The names of the named exports of the source of a module (not the ones of its `export *`).
 * @param {string} code
 * @param {string} id
 * @returns {string[]}
 */
function sourceExports(code, id) {
    const lang = /\.([mc]?ts|tsx|jsx)$/.exec(id.split('?')[0])?.[1].replace(/^[mc]/, '');
    const { body } = parseAst(code, { lang: /** @type {'ts' | 'tsx' | 'jsx' | undefined} */ (lang) });
    return body.flatMap((node) => {
        if (node.type !== 'ExportNamedDeclaration') {
            return [];
        }
        const { declaration } = node;
        if (!declaration) {
            return node.specifiers.map(({ exported }) =>
                exported.type === 'Identifier' ? exported.name : String(exported.value)
            );
        }
        if (declaration.type === 'VariableDeclaration') {
            return declaration.declarations.flatMap(({ id }) => (id.type === 'Identifier' ? [id.name] : []));
        }
        return 'id' in declaration && declaration.id?.type === 'Identifier' ? [declaration.id.name] : [];
    });
}

/**
 * The blocks of the pages: the ones of this package, and the named exports of the module of the project in their place.
 * A named export takes precedence over the same name of an `export *`. With variants, every block is a function that
 * calls the one of the current set (`__useBlocks(variant)`), so that a page renders with any of them.
 * @param {ModuleLoader} context
 * @param {string | undefined} components
 * @param {Record<string, string | null>} [variants]
 * @returns {Promise<string>}
 */
async function blocksModule(context, components, variants) {
    if (!variants || !Object.keys(variants).length) {
        const base = `export * from ${literal(BLOCKS)};`;
        if (!components) {
            return base;
        }
        const { id, names } = await exportsOf(context, components);
        return `${base}\nexport { ${names.join(', ')} } from ${literal(id)};`;
    }
    const base = await exportsOf(context, BLOCKS);
    const sets = [['', components ?? null], ...Object.entries(variants)];
    const modules = await Promise.all(sets.map(([, module]) => (module ? exportsOf(context, module) : null)));
    const names = new Set([...base.names, ...modules.flatMap((module) => module?.names ?? [])]);
    names.delete('__useBlocks');
    const imports = modules.map((module, index) =>
        module
            ? `import { ${module.names.map((name) => `${name} as __${index}_${name}`).join(', ')} } from ${literal(module.id)};`
            : ''
    );
    const objects = modules.map((module, index) =>
        ['...__base', ...(module?.names.map((name) => `${literal(name)}: __${index}_${name}`) ?? [])].join(', ')
    );
    return `import * as __base from ${literal(base.id)};
${imports.join('\n')}
const __sets = { ${sets.map(([name], index) => `${literal(name)}: { ${objects[index]} }`).join(', ')} };
let __current = __sets[''];
/** The blocks of a variant, the default ones without it. */
export const __useBlocks = (variant = '') => {
    __current = __sets[variant] ?? __sets[''];
};
${[...names].map((name) => `export const ${name} = (...args) => __current[${literal(name)}](...args);`).join('\n')}
`;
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
                    return blocksModule(this, options.components, options.variants);
                }
                return fallbackIds.get(id) ?? null;
            },
        },
    };
}

/**
 * The MDX docs of the stories as static markdown (for READMEs, `llms.txt`, a markdown copy of the docs), rendered by the
 * `markdown` environment of Vite: the pages are compiled with the markdown blocks of this package (`<Meta>`,
 * `<Canvas>`, `<ArgTypes>`, code groups, alerts, …) and executed in Node. `<Canvas>` writes the source of a story with
 * the adapter of the project annotations of `@chialab/vite-plugin-csf`, `<ArgTypes>` the API of an element from the
 * analysis of `@chialab/vite-plugin-cem` (with `sources`), when the config has them.
 * - In a build, the pages are the entries of the environment (`input`), built by rolldown: `vite build` builds it
 *   with the client, in parallel. The bundle is imported once written, and the markdown of every page is given to the
 *   `api`.
 * - In dev, a page is executed by the module runner of the environment only when the `api` asks for its markdown.
 * The other plugins of the config apply to this environment too: keep the ones meant for the browser out of it.
 * @param {MarkdownOptions} options
 * @returns {{ plugins: Plugin[]; api: MarkdownApi }}
 */
export default function markdownPlugin(options) {
    // The packages of the blocks too: Vite leaves the imports of an external package to Node, without resolving them,
    // so the pages would get the blocks of the package instead of the markdown ones. It matches packages by name.
    const noExternal = [
        ...new Set([
            ...NO_EXTERNAL,
            ...(options.blocks ?? []).flatMap((id) => packageOf(id) ?? []),
            ...(options.noExternal ?? []),
        ]),
    ];
    /** @type {'serve' | 'build'} */
    let command = 'serve';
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
        async render(files, variant = '') {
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
                const pages = (await built.promise).get(variant);
                if (!pages) {
                    throw new Error(`Unknown variant of the markdown blocks: ${variant}`);
                }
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
                        const page = await pageRunner.import(file);
                        return String(variant ? await withPageGlobals(async () => page.render(variant)) : page.default);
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
                        // In a build, every package is bundled with the pages: the bundle is imported from a folder where
                        // the dependencies of the packages do not resolve (pnpm only links the ones a package declares).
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
                                    runnerOptions: {
                                        hmr: false,
                                        // The stack traces of the pages are mapped by the runner, without the source
                                        // maps of Node, that also map every module that Node imports.
                                        sourcemapInterceptor: 'prepareStackTrace',
                                    },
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

        generateBundle() {
            if (this.environment.name !== MARKDOWN_ENVIRONMENT) {
                return;
            }
            // The modules of the bundle are ES modules: Node imports them as such, without looking at their syntax to
            // find out (`.js` files outside of a package).
            this.emitFile({ type: 'asset', fileName: 'package.json', source: '{ "type": "module" }\n' });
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
                /** @type {BuiltPages} */
                const pages = new Map(
                    ['', ...Object.keys(options.variants ?? {})].map((variant) => [variant, new Map()])
                );
                for (const chunk of Object.values(bundle)) {
                    if (chunk.type !== 'chunk' || !chunk.isEntry || !chunk.facadeModuleId) {
                        continue;
                    }
                    const url = pathToFileURL(resolve(bundleDir, chunk.fileName)).href;
                    try {
                        const file = normalizePath(chunk.facadeModuleId);
                        const markdown = await withPageGlobals(async () => {
                            const page = await import(url);
                            for (const variant of Object.keys(options.variants ?? {})) {
                                pages.get(variant)?.set(file, String(page.render(variant)));
                            }
                            return String(page.default);
                        });
                        pages.get('')?.set(file, markdown);
                    } catch (error) {
                        this.warn(`Unable to render ${chunk.facadeModuleId} to markdown: ${error}`);
                    }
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
                virtualPlugin(options),
                mdxPlugin(BLOCKS_ID, options.blocks),
                nativeAddonsPlugin,
                dynamicPackagesPlugin(noExternal),
                ...(options.plugins ?? []),
            ].map(markdownOnly),
        ],
    };
}

/**
 * The options of the renders of the pages outside of the build of a site: the ones of the plugin, the root of Vite, and
 * the Vite config whose plugins and options (aliases, the plugins of the project) the markdown environment has too: a
 * config file (`configFile`), or the config of the project as its config file exports it (`config`). Default: no config
 * file. The root defaults to the one of `config`, then to the working directory.
 * @typedef {MarkdownOptions & { root?: string; configFile?: string | false; config?: UserConfig }} RenderPagesOptions
 */

/**
 * The markdown of the pages with every set of blocks: by variant (`''` for the default blocks, then the `variants` of
 * the options), the markdown by the absolute path of the page; a page that failed is missing.
 * @param {MarkdownApi} api
 * @param {string[]} files
 * @param {RenderPagesOptions['variants']} variants
 * @returns {Promise<Map<string, Map<string, string>>>}
 */
async function renderVariants(api, files, variants) {
    /** @type {Map<string, Map<string, string>>} */
    const result = new Map();
    for (const variant of ['', ...Object.keys(variants ?? {})]) {
        const pages = await api.render(files, variant);
        /** @type {Map<string, string>} */
        const variantPages = new Map();
        files.forEach((file, index) => {
            const page = pages[index];
            if (page !== undefined) {
                variantPages.set(normalizePath(file), page);
            }
        });
        result.set(variant, variantPages);
    }
    return result;
}

/**
 * The markdown of the MDX pages with every set of blocks, from one build of the markdown environment alone, outside of
 * the build of a site: by variant (`''` for the default blocks, then the `variants` of the options), the markdown by
 * the absolute path of the page; a page that failed is missing. The other plugins the blocks read
 * (`@chialab/vite-plugin-csf`, `@chialab/vite-plugin-cem`) go in `plugins`.
 * @param {RenderPagesOptions} options
 * @returns {Promise<Map<string, Map<string, string>>>}
 */
export async function renderPageVariants({
    config = {},
    root = config.root ?? process.cwd(),
    configFile = false,
    ...options
}) {
    const markdown = markdownPlugin(options);
    await buildMarkdown({ ...config, root, configFile }, markdown.plugins);
    return renderVariants(markdown.api, Object.values(pagesOf(resolve(root), options.input)), options.variants);
}

/**
 * One build of the markdown environment alone, with the given config and the plugins of the markdown.
 * @param {InlineConfig} config
 * @param {Plugin[]} plugins
 * @returns {Promise<void>}
 */
async function buildMarkdown(config, plugins) {
    // A build sets `NODE_ENV` to `production` when it is not set: a dev server of the same process (the one of
    // VitePress, whose dynamic routes call this) would then run as a production one.
    const nodeEnv = process.env.NODE_ENV;
    try {
        const builder = await createBuilder(
            mergeConfig(config, {
                publicDir: false,
                logLevel: 'warn',
                plugins,
                // The markdown is a by-product: the time spent by the plugins is no news.
                build: { rolldownOptions: { checks: { pluginTimings: false } } },
            })
        );
        const environment = builder.environments[MARKDOWN_ENVIRONMENT];
        if (!environment) {
            throw new Error('No markdown environment.');
        }
        await builder.build(/** @type {BuildEnvironment} */ (environment));
    } finally {
        if (nodeEnv === undefined) {
            delete process.env.NODE_ENV;
        } else {
            process.env.NODE_ENV = nodeEnv;
        }
    }
}

/**
 * The markdown of the MDX pages, without writing them: a build of the markdown environment alone, outside of the build
 * of a site. For a site that asks for its pages at once (the dynamic routes of VitePress), or a script that writes them
 * (the READMEs of the packages, with the Vite config of the project as `config`). The other plugins the blocks read
 * (`@chialab/vite-plugin-csf`, `@chialab/vite-plugin-cem`) come from the config, or go in `plugins`.
 * @param {RenderPagesOptions} options
 * @returns {Promise<Map<string, string>>} The markdown by the absolute path of the page; a page that failed is missing.
 */
export async function renderPages(options) {
    return /** @type {Map<string, string>} */ ((await renderPageVariants(options)).get(''));
}

/**
 * @typedef {Object} PageRenderer
 * @property {(input: MarkdownOptions['input']) => Promise<Map<string, Map<string, string>>>} render The markdown of the
 * given pages, as `renderPageVariants` gives it.
 * @property {() => Promise<void>} close
 */

/** The modification time of a file, `undefined` when it does not exist. @param {string} file */
const mtimeOf = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs;

/**
 * A renderer of the markdown of the MDX pages that stays, for a dev server that asks for the pages again after every
 * change (the dynamic routes of VitePress): a dev server of the markdown environment alone, which evaluates the pages
 * when asked, and again only the modules whose files changed since, and the pages that import them. It watches
 * nothing: the changes are the files whose modification time changed, which the plugins of the server are told about
 * (as by their watcher) before every render. The `input` of the options is the one of `render`.
 * @param {Omit<RenderPagesOptions, 'input'>} options
 * @returns {Promise<PageRenderer>}
 */
export async function createPageRenderer({
    config = {},
    root = config.root ?? process.cwd(),
    configFile = false,
    ...options
}) {
    const markdown = markdownPlugin({ ...options, input: [] });
    const serverConfig = mergeConfig(
        { ...config, root, configFile },
        {
            publicDir: false,
            logLevel: 'warn',
            appType: 'custom',
            plugins: markdown.plugins,
            server: { middlewareMode: true, ws: false },
            // The pages are rendered in Node: no scan of the HTML files of the project for the browser.
            optimizeDeps: { noDiscovery: true },
        }
    );
    // No watcher (`mergeConfig` leaves out the `null` values): the files that changed are found by their modification
    // time when a page is rendered. A watcher would also tell the plugins about every file that other tools write in the
    // root, like the output of a build.
    serverConfig.server = { ...serverConfig.server, watch: null };
    const server = await createServer(serverConfig);
    const { moduleGraph } = server.environments[MARKDOWN_ENVIRONMENT] ?? server.environments.ssr;
    /**
     * The modification times of the files of the modules of the pages, when they were last rendered.
     * @type {Map<string, number | undefined>}
     */
    const stamps = new Map();
    return {
        async render(input) {
            for (const [file, stamp] of stamps) {
                const mtime = mtimeOf(file);
                if (mtime !== stamp) {
                    stamps.delete(file);
                    // Invalidated here and not by the watcher, which does it after awaiting the hooks of the plugins.
                    moduleGraph.onFileChange(file);
                    server.watcher.emit(mtime === undefined ? 'unlink' : 'change', file);
                }
            }
            const pages = await renderVariants(
                markdown.api,
                Object.values(pagesOf(resolve(root), input)),
                options.variants
            );
            for (const file of moduleGraph.fileToModulesMap.keys()) {
                // The files of the project: not the virtual modules, nor the packages.
                if (!stamps.has(file) && isAbsolute(file) && !file.includes('/node_modules/')) {
                    stamps.set(file, mtimeOf(file));
                }
            }
            return pages;
        },
        close: () => server.close(),
    };
}
