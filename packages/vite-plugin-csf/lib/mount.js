import { composeStories } from './compose.js';

/**
 * @import { ComposedStory } from './compose.js'
 * @import { Args, ComponentAnnotations, IndexEntry, ProjectAnnotations } from './types.js'
 */

/**
 * The stories of a project: the `entries` and the `importers` of the index of a glob (`?csf`).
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
 * @typedef {Object} MountStoryOptions
 * @property {Args} [args] Args that replace the ones of the story.
 * @property {Record<string, unknown>} [globals]
 * @property {'story' | 'docs'} [viewMode] `docs` for a story shown in a page of docs (the default), `story` for a story
 * alone.
 * @property {boolean} [play] Run the `play` function of the story. Default: `false`.
 */

/**
 * @template [TRendered=unknown]
 * @typedef {Object} MountedStory
 * @property {ComposedStory<TRendered>} story
 * @property {string} [source] The source of the story, as the adapter of the project writes it (`toSource`).
 * @property {() => Promise<void>} unmount Unmount the story from its element.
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

/**
 * Render the story with the given id into an element, with the adapter of the project: the way to show a story in any
 * page, whatever renders the page (Vue, React, plain DOM…). It throws when the index has no such story.
 * @template [TRendered=unknown]
 * @param {string} id
 * @param {HTMLElement} canvasElement
 * @param {StoriesIndex} index
 * @param {ProjectAnnotations<TRendered>} project
 * @param {MountStoryOptions} [options]
 * @returns {Promise<MountedStory<TRendered>>}
 */
export async function mountStoryOf(id, canvasElement, index, project, options = {}) {
    const story = await findStory(id, index, project);
    if (!story) {
        throw new Error(`Unknown story: ${id}`);
    }
    /** @type {string | undefined} */
    let source;
    const unmount = await story.run({
        canvasElement,
        args: options.args,
        globals: options.globals,
        viewMode: options.viewMode ?? 'docs',
        play: options.play ?? false,
        onRendered: (info) => {
            source = info.source;
        },
    });
    return { story, source, unmount };
}
