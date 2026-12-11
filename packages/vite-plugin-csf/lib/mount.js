import { composeStories } from './compose.js';

/**
 * @import { ComposedStory, ComposeOptions } from './compose.js'
 * @import { IndexEntry, ProjectAnnotations } from './types.js'
 */

/**
 * The stories of a project: the `entries` and the `importers` of `virtual:csf/index`.
 * @typedef {Object} StoriesIndex
 * @property {IndexEntry[]} entries
 * @property {Record<string, () => Promise<unknown>>} importers
 */

/**
 * @template [TRendered=unknown]
 * @typedef {ComposeOptions<TRendered> & {
 *     onImport?: (module: Record<string, unknown>) => unknown;
 * }} FindStoryOptions
 * `onImport` is called with the stories module once it is imported, before its stories are composed: to load what the
 * composition needs (the argTypes of the component of its meta, see `metaOf`). The stories are composed once the promise
 * it returns is resolved. `transformProject` changes the project annotations the stories are composed with.
 */

/**
 * The story with the given id, composed with its meta and the project annotations: its stories module is imported
 * only now. The project annotations are the ones given for a story of CSF 3, the ones of the preview of its meta for a
 * story of CSF 4 (see `composeStories`). `undefined` when the index has no such story.
 * @template [TRendered=unknown]
 * @param {string} id
 * @param {StoriesIndex} index
 * @param {ProjectAnnotations<TRendered>} project
 * @param {FindStoryOptions<TRendered>} [options]
 * @returns {Promise<ComposedStory<TRendered> | undefined>}
 */
export async function findStory(id, index, project, options = {}) {
    const entry = index.entries.find((item) => item.id === id && item.type === 'story');
    const load = entry && index.importers[entry.importPath];
    if (!load) {
        return undefined;
    }
    const module = /** @type {Record<string, unknown>} */ (await load());
    await options.onImport?.(module);
    const stories = composeStories(module, project, options);
    return (
        (entry.exportName ? stories[entry.exportName] : undefined) ?? Object.values(stories).find((s) => s.id === id)
    );
}
