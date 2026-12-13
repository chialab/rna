import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { normalizePath } from 'vite';
import { extractSources } from './indexer.js';
import { FACTORY_KIND } from './kind.js';
import { buildIndex } from './mdx.js';

export { parseCsf, toImportPath } from './indexer.js';
export { buildIndex, parseMdx } from './mdx.js';

/**
 * @import { Plugin, PluginOption } from 'vite'
 * @import { PreviewConfig } from './config.js'
 * @import { IndexEntry } from './types.js'
 */

/**
 * @typedef {Object} CsfOptions
 * @property {string} [root] The folder of the globs of `stories` and `docs`, and of the modules of `project` and
 * `preview` given by a path. Default: the Vite root. Set it in a config that other configs extend with another root
 * (the one of VitePress is its source folder), so that they find the same stories.
 * @property {string} [project] Module whose default export are the project annotations (adapter, decorators, …) of the
 * stories, or a preview created with `definePreview` (its annotations are the ones used). They are the annotations of the
 * stories of CSF 3: the ones of CSF 4 are composed with the annotations of the preview they were created from.
 * Without it, `virtual:csf/project` has empty annotations: the stories of CSF 3 have no adapter to render them.
 * Default: `preview`.
 * @property {string} [preview] Module whose default export is the preview of the project, created with `definePreview`:
 * the stories of CSF 4 create their meta from it, and it is the project annotations when `project` is not set.
 * @property {string} [previewId] The specifier the stories import the preview with (`#stories/preview`), resolved to
 * `preview`: for a preview that the stories cannot import by a path of their package (it lives in another folder of a
 * monorepo). The `paths` of the `tsconfig.json` type it.
 * @property {string[]} [stories] Globs of the stories modules of `virtual:csf/index`, relative to `root`.
 * @property {string[]} [docs] Globs of the MDX pages of `virtual:csf/index`, relative to `root`.
 * @property {boolean} [pages] `importers` also has a lazy `import()` of every MDX page, for the viewers that compile
 * them in the browser.
 * @property {boolean} [sources] `sources` has a lazy `import()` of the source code of the stories of every stories
 * module. Without it, `sources` is empty, and the build emits no chunk for them.
 * @property {PreviewConfig['order']} [order] Order of the sections and pages of the index, by title (`Section` or
 * `Section/Page`): the ones not listed come last, alphabetically. For the viewers, which list the entries in it.
 * @property {PreviewConfig['tags']} [tags] What the tags of the entries mean for the viewers: the label of their
 * badge, and whether the entries with the tag are listed.
 * @property {PreviewConfig['globalTypes']} [globalTypes] Globals: toolbar-like settings applied to every story and
 * passed to them in `context.globals`, for the viewers. `theme`, `locale`, `direction` and `motion` are applied by
 * `applyGlobals`.
 * @property {PreviewConfig['globalParams']} [globalParams] Globals also passed to the stories as URL parameters, by
 * global id: `{ locale: 'lng' }`.
 */

/**
 * The api of the plugin, for the plugins that build on the index (found by `CSF_PLUGIN`).
 * @typedef {Object} CsfApi
 * @property {() => { entries: IndexEntry[]; importPaths: string[] }} index The index of `virtual:csf/index`, as it is
 * now: built again only after a change of an MDX page or of a stories module.
 * @property {string | undefined} project The module of the project annotations of `virtual:csf/project` (`project`,
 * or `preview`), resolved against `root` when it is a path: for the plugins that optimize its dependencies.
 * @property {() => string} root The folder of the globs and of the modules: the `root` option, or the Vite root once
 * the config is resolved (the working directory before).
 * @property {CsfOptions} options The options of the plugin, as they were given: for the viewers, which show the
 * stories with `order`, `tags`, `globalTypes` and `globalParams`.
 */

/**
 * Characters of a JSON string that are not safe in the code of a module: `<` and `>` (a `</script>` when the code ends up
 * in a page) and the separators of lines and paragraphs.
 */
const UNSAFE_CHARS = /[<>\u2028\u2029]/g;

/**
 * A value as a literal of the code of a module: `JSON.stringify`, with the unsafe characters escaped.
 * @param {unknown} value
 * @returns {string}
 */
export function literal(value) {
    return (JSON.stringify(value) ?? 'undefined').replace(
        UNSAFE_CHARS,
        (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
    );
}

export const CSF_PLUGIN = 'vite-plugin-csf';

const PROJECT_ID = 'virtual:csf/project';
const INDEX_ID = 'virtual:csf/index';
const SOURCE_PREFIX = 'virtual:csf/source/';
const INDEX_FILES = /\.(mdx|stories\.[cm]?[jt]sx?)$/;

/**
 * Lazy imports by import path, as the lines of an object literal.
 * @param {string[]} paths
 * @param {(path: string) => string} specifier
 */
const importsOf = (paths, specifier) =>
    paths.map((path) => `    ${literal(path)}: () => import(${literal(specifier(path))}),`).join('\n');

/**
 * The stories and the MDX docs of a project, as modules of the pages (types in `@chialab/vite-plugin-csf/client`):
 * - `virtual:csf/index`: the index of the globs of `stories` and of `docs`: the static index of the stories and of the
 *   pages (`entries`, read without running them), a lazy `import()` of each stories module (`importers`, and of each
 *   page with `pages`) and of the source code of its stories (`sources`, with `sources`). The modules are not imported
 *   in the environments that render the pages on the server (VitePress): there `importers` and `sources` are empty;
 * - `virtual:csf/project`: the project annotations (`export { default as project }`);
 * - `previewId`, when it is set: the module of the preview.
 * @param {CsfOptions} [options]
 * @returns {Plugin<CsfApi>}
 */
export default function csfPlugin(options = {}) {
    const previewId = options.preview ? options.previewId : undefined;
    let root = resolve(options.root ?? process.cwd());
    /**
     * A module of the options, against the `root` option when it is a path that is there: without it, Vite resolves
     * the paths against its root.
     * @param {string | undefined} id
     */
    const moduleOf = (id) =>
        id && options.root && (id.startsWith('.') || existsSync(resolve(root, id)))
            ? normalizePath(resolve(root, id))
            : id;
    const project = () => moduleOf(options.project ?? options.preview);
    const globs = [...(options.docs ?? []), ...(options.stories ?? [])];
    /** @type {ReturnType<typeof buildIndex> | undefined} */
    let cached;
    const index = () => {
        cached ??= buildIndex(root, globs);
        return cached;
    };
    /**
     * The entries of the module the pages have: the pages are reloaded only when a change changes them, not for a
     * change of the code of a module that leaves its title and its stories as they are.
     * @type {string | undefined}
     */
    let loaded;

    return {
        name: CSF_PLUGIN,

        api: {
            index,
            get project() {
                return project();
            },
            root: () => root,
            options,
        },

        configResolved(config) {
            if (!options.root) {
                root = config.root;
                cached = undefined;
            }
        },

        buildStart() {
            // A new build of the watch mode: the files may have changed.
            if (this.meta.watchMode) {
                cached = undefined;
            }
        },

        resolveId: {
            // Before the resolver of Vite, which would look for the specifier of the preview in the `imports` of the
            // package of the story.
            order: 'pre',
            filter: {
                id: previewId
                    ? new RegExp(`^(?:virtual:csf\\/|${previewId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$)`)
                    : /^virtual:csf\//,
            },
            handler(id) {
                if (id === previewId && options.preview) {
                    return this.resolve(/** @type {string} */ (moduleOf(options.preview)), undefined, {
                        skipSelf: true,
                    });
                }
                return `\0${id}`;
            },
        },

        load: {
            filter: { id: /^\0virtual:csf\// },
            async handler(id) {
                if (id === `\0${INDEX_ID}`) {
                    const { entries, importPaths } = index();
                    loaded = JSON.stringify(entries);
                    const head = `export const entries = JSON.parse(${literal(loaded)});\n`;
                    if (this.environment?.config.consumer === 'server') {
                        return `${head}export const importers = {};\nexport const sources = {};\n`;
                    }
                    const pages = options.pages
                        ? entries.filter((entry) => entry.type === 'docs').map((entry) => entry.importPath)
                        : [];
                    const file = (/** @type {string} */ path) => normalizePath(resolve(root, path.slice(1)));
                    return `${head}export const importers = {
${importsOf([...importPaths, ...pages], file)}
};
export const sources = {
${options.sources ? importsOf(importPaths, (path) => `${SOURCE_PREFIX}${path.slice(1)}`) : ''}
};
`;
                }
                if (id.startsWith(`\0${SOURCE_PREFIX}`)) {
                    const file = resolve(root, id.slice(SOURCE_PREFIX.length + 1));
                    this.addWatchFile(file);
                    return `export default ${literal(extractSources(file, readFileSync(file, 'utf8')))};`;
                }
                if (id === `\0${PROJECT_ID}`) {
                    const module = project();
                    if (!module) {
                        // No project annotations: the pages that only read them (the markdown of the docs) still work;
                        // a story cannot be rendered without the adapter.
                        return 'export const project = {};\n';
                    }
                    const resolved = await this.resolve(module);
                    if (!resolved) {
                        throw new Error(`Cannot resolve the project annotations: ${module}`);
                    }
                    // The default export is the project annotations, or a preview (`definePreview`): its annotations.
                    return `import value from ${literal(resolved.id)};
export const project = value?.[Symbol.for(${literal(String(FACTORY_KIND.description))})] === 'preview' ? value.input : value;
`;
                }
            },
        },

        configureServer(server) {
            /** @param {string} file */
            const invalidate = (file) => {
                if (!INDEX_FILES.test(file)) {
                    return;
                }
                cached = undefined;
                if (loaded === undefined || JSON.stringify(index().entries) === loaded) {
                    return;
                }
                loaded = undefined;
                for (const environment of Object.values(server.environments)) {
                    const module = environment.moduleGraph.getModuleById(`\0${INDEX_ID}`);
                    if (module) {
                        environment.moduleGraph.invalidateModule(module);
                    }
                }
                server.ws.send({ type: 'full-reload' });
            };
            server.watcher.on('add', invalidate);
            server.watcher.on('change', invalidate);
            server.watcher.on('unlink', invalidate);
        },
    };
}

/**
 * The api of the CSF plugin of a list of plugins, also in nested lists: the plugins of a resolved config, or the ones of
 * a config as it is written (`PluginOption`).
 * @param {readonly PluginOption[] | undefined} plugins
 * @returns {CsfApi | undefined}
 */
export function csfApiOf(plugins) {
    for (const plugin of plugins ?? []) {
        const api = Array.isArray(plugin)
            ? csfApiOf(plugin)
            : plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === CSF_PLUGIN
              ? /** @type {Plugin<CsfApi>} */ (plugin).api
              : undefined;
        if (api) {
            return api;
        }
    }
}
