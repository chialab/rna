import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { globSync } from 'tinyglobby';
import { createRunnableDevEnvironment, normalizePath } from 'vite';
import mdxPlugin from './compile.js';
import remarkDocs from './remark-docs.js';
import { escapeRegExp, literal } from './utils.js';

/**
 * @import { Plugin, RunnableDevEnvironment } from 'vite'
 */

export { remarkDocs };

/**
 * @typedef {Object} MarkdownOptions
 * @property {string} [project] Module whose default export are the project annotations of the stories
 * (`@chialab/vite-plugin-csf`): `adapter.toSource` writes the source of the stories of `<Canvas>`. Without it `<Canvas>`
 * writes no source.
 * @property {string[] | Record<string, string>} input The MDX pages: globs relative to the Vite root, or entries by name
 * (`{ README: 'src/my-button.mdx' }`), like the entries of a library build. A page is written to `<outDir>/<name>.md`;
 * the name of a page found by a glob is its path relative to the root, without the extension.
 * @property {string} [outDir] Where the build writes the markdown of the pages, relative to the Vite root. A file is
 * written only when its content changed. Without it nothing is written: the markdown is read through the `api` of the
 * plugin.
 * @property {string[]} [blocks] Modules the pages import the blocks from (`<Meta>`, `<Canvas>`, `<ArgTypes>`, …): in
 * the pages they are the markdown blocks of this package.
 * @property {string} [components] Module whose named exports replace or add markdown blocks: React components that
 * return markdown, like the ones of `@chialab/vite-plugin-csf-markdown/blocks`, which they can wrap. For example a
 * `Canvas` that writes a live story of the site that shows the pages (`<Story of="…" />`, with the id of
 * `storyOf(story)`), or a `CodeGroup` that keeps the `::: code-group` of VitePress.
 * @property {string[]} [noExternal] Packages bundled with the pages, because they need the plugins of the environment
 * (JSX, sub-imports, …). The stubbed packages are always bundled.
 * @property {Record<string, string>} [stubs] Packages never needed to write markdown (native modules, heavy
 * libraries), replaced by the given code.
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
export const MARKDOWN_PLUGIN = 'vite-plugin-csf-markdown';

const PROJECT_ID = 'virtual:csf-markdown/project';
/** The blocks of the pages: the ones of this package, replaced or completed by the ones of the project. */
const BLOCKS_ID = 'virtual:csf-markdown/blocks';
/** The elements of `@chialab/vite-plugin-cem`, and the module in their place when the config has no analysis. */
const ELEMENTS_ID = 'virtual:custom-elements';
const NO_ELEMENTS_ID = 'virtual:csf-markdown/no-elements';

/** The markdown blocks of the pages: the components they use without importing them, and the modules they import. */
const BLOCKS = normalizePath(fileURLToPath(new URL('./blocks.js', import.meta.url)));

/** This package is bundled with the pages: the components of the pages render with it. */
const NO_EXTERNAL = ['@chialab/vite-plugin-csf-markdown'];

/**
 * React renders the pages to markdown: it is a dependency of this package, not of the projects whose pages it renders.
 * The pages import its JSX runtime through `./react/` (see `compile.js`), where it resolves. In dev, the module runner
 * imports it with Node; in a build, it is external with its absolute path (`externalsPlugin`).
 */
const REACT = ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'];

/** Logs of the build that are expected: the stubs miss exports, and the bundle is not meant for a browser. */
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
 * Replace the given packages (and their subpaths) with the given code.
 * @param {Record<string, string>} stubs
 * @returns {Plugin}
 */
function stubsPlugin(stubs) {
    const names = Object.keys(stubs);
    if (!names.length) {
        return { name: 'csf-markdown-stubs' };
    }
    const pattern = new RegExp(`^(${names.map(escapeRegExp).join('|')})(\\/.*)?$`);
    return {
        name: 'csf-markdown-stubs',
        enforce: 'pre',
        resolveId: {
            filter: { id: pattern },
            handler(id) {
                return `\0csf-markdown-stub:${id}`;
            },
        },
        load: {
            filter: { id: /^\0csf-markdown-stub:/ },
            handler(id) {
                const name = id.slice('\0csf-markdown-stub:'.length).match(pattern)?.[1] ?? '';
                return stubs[name] ?? '';
            },
        },
    };
}

/**
 * In the build, the bundle is imported from a folder where the dependencies of the packages are not resolvable
 * (pnpm only links the dependencies a package declares): the external ones are imported by their absolute path.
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
                return resolved.id.includes('/node_modules/') && /\.[cm]?js$/.test(resolved.id)
                    ? { id: resolved.id, external: 'absolute' }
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
 * The project annotations and the blocks of the pages. Without `@chialab/vite-plugin-cem` (and its `sources`) in the
 * config, the elements module has no elements: `<ArgTypes>` writes nothing.
 * @param {MarkdownOptions} options
 * @returns {Plugin}
 */
function virtualPlugin(options) {
    return {
        name: 'csf-markdown-virtual',
        resolveId: {
            filter: { id: /^virtual:(csf-markdown\/|custom-elements$)/ },
            handler(id) {
                // `vite-plugin-cem` resolves its module before this plugin (`enforce: 'pre'`).
                return `\0${id === ELEMENTS_ID ? NO_ELEMENTS_ID : id}`;
            },
        },
        load: {
            filter: { id: /^\0virtual:csf-markdown\// },
            async handler(id) {
                if (id === `\0${BLOCKS_ID}`) {
                    return blocksModule(this, options.components);
                }
                if (id === `\0${NO_ELEMENTS_ID}`) {
                    return 'export const keys = [];\nexport const load = async () => undefined;\n';
                }
                if (id === `\0${PROJECT_ID}`) {
                    if (!options.project) {
                        return 'export const project = {};';
                    }
                    const resolved = await this.resolve(options.project);
                    if (!resolved) {
                        throw new Error(`Cannot resolve the project annotations: ${options.project}`);
                    }
                    return `export { default as project } from ${literal(resolved.id)};`;
                }
                return null;
            },
        },
    };
}

/**
 * The MDX docs of the stories as static markdown (READMEs, `llms.txt`, a markdown copy of the docs), rendered by the
 * `markdown` environment of Vite: the pages are compiled with the markdown blocks of this package (`<Meta>`,
 * `<Canvas>`, `<ArgTypes>`, code groups, alerts, …) and executed in Node. `<Canvas>` writes the source of a story with
 * the adapter of the project annotations (`project`), `<ArgTypes>` the API of an element from the analysis of
 * `@chialab/vite-plugin-cem` (with `sources`), when the config has it.
 * - In a build, the pages are the entries of the environment (`input`), built by rolldown: `vite build` builds it
 *   with the client, in parallel. The bundle is imported once written, and the markdown of every page is written to
 *   `outDir` (when given) and given to the `api`.
 * - In dev, a page is executed by the module runner of the environment only when the `api` asks for its markdown.
 * The other plugins of the config apply to this environment too: keep the ones meant for the browser out of it.
 * @param {MarkdownOptions} options
 * @returns {{ plugins: Plugin[]; api: MarkdownApi }}
 */
export default function markdownPlugin(options) {
    const noExternal = [...NO_EXTERNAL, ...(options.noExternal ?? []), ...Object.keys(options.stubs ?? {})];
    /** @type {'serve' | 'build'} */
    let command = 'serve';
    /** @type {string | undefined} */
    let outDir;
    /** @type {RunnableDevEnvironment | undefined} */
    let environment;
    let built = pagesOfBuild();
    let settled = false;

    /** @type {MarkdownApi} */
    const api = {
        async render(files) {
            if (command === 'build') {
                const pages = await built.promise;
                return files.map((file) => pages.get(normalizePath(file)));
            }
            if (!environment) {
                throw new Error('The markdown environment is not running.');
            }
            const runner = environment.runner;
            return Promise.all(
                files.map(async (file) => {
                    try {
                        return String((await runner.import(file)).default);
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

        config(config, { command }) {
            const viteRoot = resolve(config.root ?? process.cwd());
            // The entries of the build; in dev the pages are imported when asked.
            const input = command === 'build' ? pagesOf(viteRoot, options.input) : {};
            return {
                environments: {
                    [MARKDOWN_ENVIRONMENT]: {
                        consumer: 'server',
                        // In a build, `externalsPlugin` chooses the external modules, and imports them by their absolute paths.
                        resolve: command === 'serve' ? { noExternal, external: REACT } : { noExternal: true },
                        optimizeDeps: { noDiscovery: true, include: [] },
                        dev: {
                            createEnvironment: (name, environmentConfig) =>
                                createRunnableDevEnvironment(name, environmentConfig),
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
                                // The stubs do not export what the real modules do: like in dev, it is undefined.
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
                    // One config for every environment: the plugins (and what they computed) are shared.
                    sharedConfigBuild: true,
                    async buildApp(builder) {
                        await Promise.all(Object.values(builder.environments).map((env) => builder.build(env)));
                    },
                },
            };
        },

        configResolved(config) {
            command = config.command;
            outDir = options.outDir ? resolve(config.root, options.outDir) : undefined;
        },

        configureServer(server) {
            environment = /** @type {RunnableDevEnvironment} */ (server.environments[MARKDOWN_ENVIRONMENT]);
        },

        buildStart() {
            if (this.environment.name === MARKDOWN_ENVIRONMENT) {
                // Dates in the pages must not depend on the machine.
                process.env.TZ = 'UTC';
                // A new build (watch mode): the pages of the previous one are stale.
                if (settled) {
                    built = pagesOfBuild();
                    settled = false;
                }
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
                // A new URL for every build: Node caches the modules it imported.
                const version = Date.now();
                const bundleDir = resolve(config.root, config.build.outDir);
                /** @type {Map<string, string>} */
                const pages = new Map();
                /** @type {string[]} */
                const written = [];
                for (const chunk of Object.values(bundle)) {
                    if (chunk.type !== 'chunk' || !chunk.isEntry || !chunk.facadeModuleId) {
                        continue;
                    }
                    const url = `${pathToFileURL(resolve(bundleDir, chunk.fileName)).href}?v=${version}`;
                    try {
                        const markdown = String((await import(url)).default);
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

    return {
        api,
        plugins: [
            coordinator,
            ...[
                externalsPlugin(noExternal),
                stubsPlugin(options.stubs ?? {}),
                virtualPlugin(options),
                mdxPlugin({
                    remarkPlugins: [remarkDocs],
                    components: BLOCKS_ID,
                    aliases: Object.fromEntries((options.blocks ?? []).map((id) => [id, BLOCKS_ID])),
                }),
                ...(options.plugins ?? []),
            ].map(markdownOnly),
        ],
    };
}
