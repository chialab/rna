import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { normalizePath } from 'vite';
import { buildStoriesIndex, extractSources } from './indexer.js';

export { parseCsf, toImportPath } from './indexer.js';
export { buildDocsIndex, parseMdx } from './mdx.js';

/**
 * @import { Plugin, ViteDevServer } from 'vite'
 * @import { IndexEntry } from './types.js'
 */

/**
 * @typedef {Object} CsfOptions
 * @property {string[]} stories Globs of the stories modules, relative to the Vite root.
 * @property {string} [project] Module whose default export are the project annotations (adapter, decorators, …) of the
 * stories. Without it, `virtual:csf/project` has empty annotations: the stories have no adapter to render them.
 */

/**
 * The api of the plugin, for the plugins that build on the stories (found by `CSF_PLUGIN`).
 * @typedef {Object} CsfApi
 * @property {() => { entries: IndexEntry[]; importPaths: string[] }} index The static index of the stories, as
 * `virtual:csf/index` has it.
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

/**
 * @typedef {Object} IndexWatcherOptions
 * @property {string} id The id of the virtual module of the index.
 * @property {RegExp} files The files whose changes can change the entries of the index.
 * @property {() => unknown} entries The entries of the index, as they are now.
 * @property {() => void} [onChange] Called on every change of one of the files, before the entries are compared: to
 * drop what is cached of them.
 */

/**
 * The entries a virtual module of an index was made with, to reload the pages only when a change of a file changes
 * them: a changed module whose entries stay the same (its code, not its title or its stories) does not.
 * @param {IndexWatcherOptions} options
 */
export function createIndexWatcher({ id, files, entries, onChange }) {
    /**
     * The entries of the module the pages have.
     * @type {string | undefined}
     */
    let loaded;

    return {
        /**
         * Keep the entries the module is made with: call it when the module is loaded.
         * @param {unknown} value
         */
        loaded(value) {
            loaded = JSON.stringify(value);
        },

        /**
         * Watch the files of a dev server: when their entries change, invalidate the module in every environment and
         * reload the pages.
         * @param {ViteDevServer} server
         */
        watch(server) {
            /** @param {string} file */
            const invalidate = (file) => {
                if (!files.test(file)) {
                    return;
                }
                onChange?.();
                if (loaded === undefined || JSON.stringify(entries()) === loaded) {
                    return;
                }
                loaded = undefined;
                for (const environment of Object.values(server.environments)) {
                    const module = environment.moduleGraph.getModuleById(`\0${id}`);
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

export const CSF_PLUGIN = 'vite-plugin-csf';

const INDEX_ID = 'virtual:csf/index';
const PROJECT_ID = 'virtual:csf/project';
const SOURCE_PREFIX = 'virtual:csf/source/';
const STORIES_FILE = /\.stories\.[cm]?[jt]sx?$/;

/**
 * The stories of the project, as modules of the pages (types in `@chialab/vite-plugin-csf/client`):
 * - `virtual:csf/index`: the static index of the stories (`entries`, read without running them), a lazy `import()` of
 *   each stories module (`importers`) and of the source code of its stories (`sources`);
 * - `virtual:csf/project`: the project annotations (`export { default as project }`).
 * @param {CsfOptions} options
 * @returns {Plugin<CsfApi> & { api: CsfApi }}
 */
export default function csfPlugin(options) {
    let root = process.cwd();
    // A new or removed stories module changes the index; a changed one only when its title or its stories change (the
    // modules are parsed again only when their code changed).
    const watcher = createIndexWatcher({
        id: INDEX_ID,
        files: STORIES_FILE,
        entries: () => buildStoriesIndex(root, options.stories).entries,
    });

    return {
        name: CSF_PLUGIN,

        api: {
            index: () => buildStoriesIndex(root, options.stories),
        },

        configResolved(config) {
            root = config.root;
        },

        resolveId: {
            filter: { id: /^virtual:csf\// },
            handler(id) {
                return `\0${id}`;
            },
        },

        load: {
            filter: { id: /^\0virtual:csf\// },
            async handler(id) {
                if (id.startsWith(`\0${SOURCE_PREFIX}`)) {
                    const file = resolve(root, id.slice(SOURCE_PREFIX.length + 1));
                    this.addWatchFile(file);
                    return `export default ${literal(extractSources(file, readFileSync(file, 'utf8')))};`;
                }
                if (id === `\0${PROJECT_ID}`) {
                    if (!options.project) {
                        // No project annotations: the pages that only read them (the markdown of the docs) still work;
                        // a story cannot be rendered without the adapter.
                        return 'export const project = {};\n';
                    }
                    const resolved = await this.resolve(options.project);
                    if (!resolved) {
                        throw new Error(`Cannot resolve the project annotations: ${options.project}`);
                    }
                    return `export { default as project } from ${literal(resolved.id)};`;
                }
                if (id !== `\0${INDEX_ID}`) {
                    return;
                }
                const { entries, importPaths } = buildStoriesIndex(root, options.stories);
                watcher.loaded(entries);
                const importers = importPaths.map(
                    (path) =>
                        `    ${literal(path)}: () => import(${literal(normalizePath(resolve(root, path.slice(1))))}),`
                );
                const sources = importPaths.map(
                    (path) => `    ${literal(path)}: () => import(${literal(`${SOURCE_PREFIX}${path.slice(1)}`)}),`
                );
                return `export const entries = JSON.parse(${literal(JSON.stringify(entries))});\nexport const importers = {\n${importers.join('\n')}\n};\nexport const sources = {\n${sources.join('\n')}\n};\n`;
            },
        },

        configureServer(server) {
            watcher.watch(server);
        },
    };
}
