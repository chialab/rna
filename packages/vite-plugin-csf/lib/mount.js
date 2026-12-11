import { composeStories } from './compose.js';

/**
 * @import { ComposedStory } from './compose.js'
 * @import { ComponentAnnotations, IndexEntry, ProjectAnnotations } from './types.js'
 */

/**
 * The stories of a project: the `entries` and the `importers` of `virtual:csf/index`.
 * @typedef {Object} StoriesIndex
 * @property {IndexEntry[]} entries
 * @property {Record<string, () => Promise<unknown>>} importers
 */

/**
 * @typedef {Object} FindStoryOptions
 * @property {(module: { default?: ComponentAnnotations } & Record<string, unknown>) => unknown} [onImport] Called with the stories module once it is imported,
 * before its stories are composed: to load what the composition needs (the argTypes of the component of the meta). The
 * stories are composed once the promise it returns is resolved.
 */

/**
 * The story with the given id, composed with its meta and the project annotations: its stories module is imported
 * only now. `undefined` when the index has no such story.
 * @template [TRendered=unknown]
 * @param {string} id
 * @param {StoriesIndex} index
 * @param {ProjectAnnotations<TRendered>} project
 * @param {FindStoryOptions} [options]
 * @returns {Promise<ComposedStory<TRendered> | undefined>}
 */
export async function findStory(id, index, project, options = {}) {
    const entry = index.entries.find((item) => item.id === id && item.type === 'story');
    const load = entry && index.importers[entry.importPath];
    if (!load) {
        return undefined;
    }
    const module = /** @type {Parameters<typeof composeStories<TRendered>>[0]} */ (await load());
    await options.onImport?.(module);
    const stories = composeStories(module, project);
    return (
        (entry.exportName ? stories[entry.exportName] : undefined) ?? Object.values(stories).find((s) => s.id === id)
    );
}
