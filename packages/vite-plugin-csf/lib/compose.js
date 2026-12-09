import { storyNameFromExport, toId } from './ids.js';

/**
 * @import { Args, ArgTypes, ComponentAnnotations, Parameters, ProjectAnnotations, StoryAnnotations, StoryContext, StoryFn } from './types.js'
 */

/**
 * The options of a run of a story.
 * @typedef {Object} RunOptions
 * @property {HTMLElement} canvasElement The element the story is mounted in.
 * @property {Args} [args] Args that replace the ones of the story.
 * @property {Record<string, unknown>} [globals]
 * @property {'story' | 'docs'} [viewMode]
 * @property {boolean} [play] Run the `play` function of the story. Default: `true`.
 * @property {(info: { source?: string }) => void} [onRendered] Called once the story is mounted, before `play` runs.
 */

/**
 * A story composed with its meta and the project annotations.
 * @template [TRendered=unknown]
 * @typedef {Object} ComposedStory
 * @property {string} id
 * @property {string} title
 * @property {string} name
 * @property {string} [component]
 * @property {string[]} tags
 * @property {Args} args
 * @property {ArgTypes} argTypes
 * @property {Parameters} parameters
 * @property {StoryAnnotations<TRendered>} story Raw story annotations, for extensions such as `visualRegression`.
 * @property {(options: RunOptions) => Promise<() => Promise<void>>} run Run the story lifecycle: render (decorated),
 * mount, play. Returns a cleanup function.
 */

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
const isPlainObject = (value) =>
    typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/**
 * Deep merge plain objects, arrays and everything else are replaced (same as Storybook parameters).
 * @param {(Parameters | undefined)[]} sources
 * @returns {Parameters}
 */
export function mergeParameters(...sources) {
    /** @type {Parameters} */
    const result = {};
    for (const source of sources) {
        if (!source) {
            continue;
        }
        for (const [key, value] of Object.entries(source)) {
            const current = result[key];
            result[key] = isPlainObject(value) && isPlainObject(current) ? mergeParameters(current, value) : value;
        }
    }
    return result;
}

/**
 * @param {(ArgTypes | undefined)[]} sources
 * @returns {ArgTypes}
 */
function mergeArgTypes(...sources) {
    return /** @type {ArgTypes} */ (mergeParameters(...sources));
}

/**
 * Compose a story with its meta and the project annotations.
 * @template [TRendered=unknown]
 * @param {string} exportName
 * @param {StoryAnnotations<TRendered>} story
 * @param {ComponentAnnotations<TRendered>} meta
 * @param {ProjectAnnotations<TRendered>} project
 * @returns {ComposedStory<TRendered>}
 */
export function composeStory(exportName, story, meta, project) {
    const title = meta.title ?? 'Untitled';
    const name = story.name ?? storyNameFromExport(exportName);
    const id = toId(meta.id ?? title, storyNameFromExport(exportName));
    const tags = [...new Set([...(project.tags ?? []), ...(meta.tags ?? []), ...(story.tags ?? [])])];
    /** @type {Args} */
    const args = { ...project.args, ...meta.args, ...story.args };
    const argTypes = mergeArgTypes(
        project.inferArgTypes?.({ component: meta.component }),
        project.argTypes,
        meta.argTypes,
        story.argTypes
    );
    const parameters = mergeParameters(project.parameters, meta.parameters, story.parameters);
    // Story decorators are the innermost, project decorators the outermost.
    const decorators = [...(story.decorators ?? []), ...(meta.decorators ?? []), ...(project.decorators ?? [])];
    const render = story.render ?? meta.render ?? project.render ?? project.adapter.render;

    return {
        id,
        title,
        name,
        component: meta.component,
        tags,
        args,
        argTypes,
        parameters,
        story,
        async run({ canvasElement, args: overrides, globals = {}, viewMode = 'story', play = true, onRendered }) {
            /** @type {(() => void | Promise<void>)[]} */
            const cleanups = [];
            const cleanup = async () => {
                for (const fn of cleanups.splice(0).reverse()) {
                    await fn();
                }
            };
            /** @type {StoryContext<TRendered>} */
            const context = {
                id,
                title,
                name,
                component: meta.component,
                tags,
                args: { ...args, ...overrides },
                argTypes,
                parameters,
                globals,
                canvasElement,
                viewMode,
                onUnmount: (fn) => {
                    cleanups.push(fn);
                },
            };

            if (!render) {
                throw new Error(`Story "${id}" has no render function and the adapter has no default one.`);
            }

            // One context for the decorators and the render, as Storybook's `decorateStory` does: the updates that a
            // decorator gives to its `storyFn` accumulate in it, so the inner decorators and the render get the same
            // context, also when a decorator calls its `storyFn` again. The `args` of an update are merged with the
            // args, not a replacement of them.
            /** @type {StoryContext<TRendered>} */
            let current = context;
            /**
             * @param {(context: StoryContext<TRendered>) => TRendered} storyFn
             * @returns {StoryFn<TRendered>}
             */
            const bind = (storyFn) => (update) => {
                current = { ...current, ...update, args: { ...current.args, ...update?.args } };
                return storyFn(current);
            };
            /** @type {(context: StoryContext<TRendered>) => TRendered} */
            const decorated = decorators.reduce(
                (storyFn, decorator) => {
                    const next = bind(storyFn);
                    return (/** @type {StoryContext<TRendered>} */ ctx) => decorator(next, ctx);
                },
                /** @type {(context: StoryContext<TRendered>) => TRendered} */ ((ctx) => render(ctx.args, ctx))
            );

            /** @type {string | undefined} */
            let source;
            /** @type {ReturnType<typeof project.adapter.mount>} */
            let unmount;
            try {
                const result = decorated(context);
                try {
                    source = project.adapter.toSource?.(result, context) || undefined;
                } catch (error) {
                    console.error(error);
                }
                unmount = project.adapter.mount(result, canvasElement, context);
            } catch (error) {
                // What the decorators registered is cleaned up when the story does not get mounted, too.
                await cleanup();
                throw error;
            }
            onRendered?.({ source });
            if (play && story.play) {
                await story.play(context);
            }

            return async () => {
                await unmount?.();
                await cleanup();
            };
        },
    };
}

/**
 * Compose all the stories of a CSF module, using the same rules as the indexer.
 * @template [TRendered=unknown]
 * @param {{ default?: ComponentAnnotations<TRendered> } & Record<string, unknown>} module
 * @param {ProjectAnnotations<TRendered>} project
 * @returns {Record<string, ComposedStory<TRendered>>}
 */
export function composeStories(module, project) {
    /** @type {Record<string, ComposedStory<TRendered>>} */
    const result = {};
    const meta = module.default;
    if (!meta) {
        return result;
    }
    for (const [exportName, value] of Object.entries(module)) {
        // The meta is not a story, also when it is a named export too (`export const meta = {}; export default meta;`).
        if (exportName !== 'default' && !exportName.startsWith('__') && value !== meta) {
            result[exportName] = composeStory(
                exportName,
                /** @type {StoryAnnotations<TRendered>} */ (value ?? {}),
                meta,
                project
            );
        }
    }
    return result;
}
