import { resolve } from 'node:path';
import type { IndexEntry } from '@chialab/vite-plugin-csf';
import { buildDocsIndex, buildStoriesIndex, createIndexWatcher, literal } from '@chialab/vite-plugin-csf/vite';
import { normalizePath, type Plugin } from 'vite';

export const INDEXER_PLUGIN = 'workbench-indexer';

/** The api of the indexer, for the plugins that build on the stories and the docs pages (found by `INDEXER_PLUGIN`). */
export interface IndexerApi {
    /** The static index of the stories, as `virtual:workbench/index` has it. */
    storiesIndex(): { entries: IndexEntry[]; importPaths: string[] };
    /** The entries of the MDX pages, as `virtual:workbench/index` has them. */
    docsIndex(): IndexEntry[];
}

const INDEX_ID = 'virtual:workbench/index';

/**
 * The index of the workbench, `virtual:workbench/index`: the stories found by the globs of `stories` (the `?csf`
 * imports of `vite-plugin-csf`) and, after them, the MDX pages found by the globs of `docs`, with a lazy `import()` of
 * every page.
 */
export default function indexerPlugin(stories: string[], docs: string[]): Plugin<IndexerApi> {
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

        api: { storiesIndex: () => buildStoriesIndex(root, stories), docsIndex },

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
                const indexes = stories.map((glob) => `${normalizePath(resolve(root, glob))}?csf`);
                return `${indexes.map((index, i) => `import * as stories${i} from ${literal(index)};`).join('\n')}

const stories = [${indexes.map((_, i) => `stories${i}`).join(', ')}];
export const sources = Object.assign({}, ...stories.map((index) => index.sources));
export const entries = [
    // A story of more globs is indexed once.
    ...new Map(stories.flatMap((index) => index.entries).map((entry) => [entry.id, entry])).values(),
    ...${literal(pages)},
];
export const importers = {
    ...Object.assign({}, ...stories.map((index) => index.importers)),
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
