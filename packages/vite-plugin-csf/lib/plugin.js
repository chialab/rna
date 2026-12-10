import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePath } from 'vite';
import { extractSources } from './indexer.js';
import { buildIndex, buildIndexTree } from './mdx.js';

export { buildStoriesIndex, parseCsf, toImportPath } from './indexer.js';
export { buildDocsIndex, buildIndex, buildIndexTree, parseMdx } from './mdx.js';

/**
 * @import { Plugin, ViteDevServer } from 'vite'
 */

/**
 * @typedef {import('./mdx.js').IndexTreeItem} IndexTreeItem
 */

/**
 * @typedef {Object} CsfOptions
 * @property {string} [project] Module whose default export are the project annotations (adapter, decorators, …) of the
 * stories. Without it, `virtual:csf/project` has empty annotations: the stories have no adapter to render them.
 * @property {string} [route] The path of the pages of the `tree` of an index: its items are linked to `<route><id>`.
 * Default: `/`.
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

const PROJECT_ID = 'virtual:csf/project';
const SOURCE_PREFIX = 'virtual:csf/source/';
const INDEX_PREFIX = 'virtual:csf/index?glob=';
const INDEX_QUERY = '?csf';
const INDEX_FILES = /\.(mdx|stories\.[cm]?[jt]sx?)$/;
const MOUNT = normalizePath(fileURLToPath(new URL('./mount.js', import.meta.url)));

/**
 * The code of the module of the index of a glob.
 * @param {string} root
 * @param {ReturnType<typeof buildIndex>} index
 * @param {string | undefined} route
 * @returns {string}
 */
function indexModule(root, { entries, importPaths }, route) {
    const importers = importPaths.map(
        (path) => `    ${literal(path)}: () => import(${literal(normalizePath(resolve(root, path.slice(1))))}),`
    );
    const sources = importPaths.map(
        (path) => `    ${literal(path)}: () => import(${literal(`${SOURCE_PREFIX}${path.slice(1)}`)}),`
    );
    // The composition and the project annotations are imported only to load a story: a page that only reads the index
    // (the sidebar of a site, rendered on the server too) does not run them.
    return `const mount = () => Promise.all([import(${literal(MOUNT)}), import(${literal(PROJECT_ID)})]);

export const entries = JSON.parse(${literal(JSON.stringify(entries))});
export const importers = {
${importers.join('\n')}
};
export const sources = {
${sources.join('\n')}
};
export const tree = JSON.parse(${literal(JSON.stringify(buildIndexTree(entries, route)))});
export const loadStory = async (id) => {
    const [{ findStory }, { project }] = await mount();
    return findStory(id, { entries, importers }, project);
};
export const mountStory = async (id, canvasElement, options) => {
    const [{ mountStoryOf }, { project }] = await mount();
    return mountStoryOf(id, canvasElement, { entries, importers }, project, options);
};
`;
}

/**
 * The stories and the MDX docs of a project, as modules of the pages (types in `@chialab/vite-plugin-csf/client`):
 * - an import of a glob of MDX pages and stories modules with the `?csf` query is their index:
 *   the static index of the stories and of the pages (`entries`, read without running them), a lazy `import()` of each
 *   stories module (`importers`) and of the source code of its stories (`sources`), their `tree`, and `loadStory` and
 *   `mountStory` to load or mount a story by its id;
 * - `virtual:csf/project`: the project annotations (`export { default as project }`).
 * @param {CsfOptions} [options]
 * @returns {Plugin}
 */
export default function csfPlugin(options = {}) {
    let root = process.cwd();
    /**
     * The watchers of the indexes, by their glob: a new or removed file changes an index; a changed one only when its
     * title or its stories change (the modules are parsed again only when their code changed).
     * @type {Map<string, ReturnType<typeof createIndexWatcher>>}
     */
    const watchers = new Map();
    /** @type {ViteDevServer | undefined} */
    let server;

    return {
        name: CSF_PLUGIN,

        configResolved(config) {
            root = config.root;
        },

        resolveId: {
            // Before the resolver of Vite, which would resolve the path of a single file.
            order: 'pre',
            filter: { id: [/^virtual:csf\//, /\?csf$/] },
            handler(id, importer) {
                if (id.startsWith('virtual:csf/')) {
                    return `\0${id}`;
                }
                const glob = resolve(importer ? dirname(importer) : root, id.slice(0, -INDEX_QUERY.length));
                return `\0${INDEX_PREFIX}${encodeURIComponent(normalizePath(relative(root, glob)))}`;
            },
        },

        load: {
            filter: { id: /^\0virtual:csf\// },
            async handler(id) {
                if (id.startsWith(`\0${INDEX_PREFIX}`)) {
                    const glob = decodeURIComponent(id.slice(INDEX_PREFIX.length + 1));
                    let watcher = watchers.get(glob);
                    if (!watcher) {
                        watcher = createIndexWatcher({
                            id: id.slice(1),
                            files: INDEX_FILES,
                            entries: () => buildIndex(root, [glob]).entries,
                        });
                        watchers.set(glob, watcher);
                        if (server) {
                            watcher.watch(server);
                        }
                    }
                    const index = buildIndex(root, [glob]);
                    watcher.loaded(index.entries);
                    return indexModule(root, index, options.route);
                }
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
            },
        },

        configureServer(devServer) {
            server = devServer;
            for (const watcher of watchers.values()) {
                watcher.watch(devServer);
            }
        },
    };
}
