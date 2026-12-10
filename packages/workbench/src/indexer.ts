import { resolve } from 'node:path';
import type { IndexEntry } from '@chialab/vite-plugin-csf';
import { buildDocsIndex, createIndexWatcher, literal } from '@chialab/vite-plugin-csf/vite';
import { normalizePath, type Plugin } from 'vite';

export const INDEXER_PLUGIN = 'workbench-indexer';

/** The api of the indexer, for the plugins that build on the docs pages (found by `INDEXER_PLUGIN`). */
export interface IndexerApi {
    /** The entries of the MDX pages, as `virtual:workbench/index` has them. */
    docsIndex(): IndexEntry[];
}

const INDEX_ID = 'virtual:workbench/index';

/**
 * The index of the workbench, `virtual:workbench/index`: the stories of `virtual:csf/index` and, after them, the MDX
 * pages found by the globs of `docs`, with a lazy `import()` of every page.
 */
export default function indexerPlugin(docs: string[]): Plugin<IndexerApi> {
    let root = process.cwd();
    /** The entries of the MDX pages, until a page or a stories module changes. */
    let entries: IndexEntry[] | undefined;
    const docsIndex = () => {
        entries ??= buildDocsIndex(root, docs);
        return entries;
    };
    // A new or removed page changes the index; a changed one (or the stories module its title comes from) only when its
    // entry changes.
    const watcher = createIndexWatcher({
        id: INDEX_ID,
        files: /\.(mdx|stories\.[cm]?[jt]sx?)$/,
        entries: docsIndex,
        onChange: () => {
            entries = undefined;
        },
    });

    return {
        name: INDEXER_PLUGIN,

        api: { docsIndex },

        configResolved(config) {
            root = config.root;
        },

        buildStart() {
            // A new build of the watch mode: the pages may have changed.
            if (this.meta.watchMode) {
                entries = undefined;
            }
        },

        resolveId: {
            filter: { id: new RegExp(`^${INDEX_ID}$`) },
            handler: () => `\0${INDEX_ID}`,
        },

        load: {
            filter: { id: new RegExp(`^\0${INDEX_ID}$`) },
            handler() {
                const pages = docsIndex();
                watcher.loaded(pages);
                const importers = pages.map(
                    ({ importPath }) =>
                        `    ${literal(importPath)}: () => import(${literal(normalizePath(resolve(root, importPath.slice(1))))}),`
                );
                return `import { entries as stories, importers as storiesImporters, sources } from 'virtual:csf/index';

export { sources };
export const entries = [...stories, ...${literal(pages)}];
export const importers = {
    ...storiesImporters,
${importers.join('\n')}
};
`;
            },
        },

        configureServer(server) {
            watcher.watch(server);
        },
    };
}
