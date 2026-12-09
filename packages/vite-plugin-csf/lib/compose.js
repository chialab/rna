import { storyNameFromExport, toId } from './ids.js';

/**
 * @import { Args, ArgTypes, ComponentAnnotations, Parameters, ProjectAnnotations, StoryAnnotations, StoryContext } from './types.js'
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
 * The options of a render of a story, without mounting it.
 * @typedef {Object} RenderOptions
 * @property {HTMLElement} [canvasElement] The element the story will be mounted in, if any.
 * @property {Args} [args] Args that replace the ones of the story.
 * @property {Record<string, unknown>} [globals]
 * @property {'story' | 'docs'} [viewMode]
 */

/**
 * A story rendered (decorated), not mounted.
 * @template [TRendered=unknown]
 * @typedef {Object} RenderedStory
 * @property {TRendered} result What the render and the decorators returned, for the `mount` of the adapter.
 * @property {StoryContext<TRendered>} context The context of the render.
 * @property {string} [source] The source of the result, from the `toSource` of the adapter.
 * @property {() => Promise<void>} cleanup Run what the decorators registered with `onUnmount`, in reverse order.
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
 * @property {(options?: RenderOptions) => RenderedStory<TRendered>} render Render the story (decorated), without
 * mounting it: its result and its source, also where nothing is mounted (in Node).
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

    /**
     * @param {RenderOptions} [options]
     * @returns {RenderedStory<TRendered>}
     */
    const renderStory = ({ canvasElement, args: overrides, globals = {}, viewMode = 'story' } = {}) => {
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

        /**
         * @param {Partial<StoryContext<TRendered>>} [update]
         * @returns {TRendered}
         */
        const base = (update) => {
            const ctx = { ...context, ...update, args: { ...context.args, ...update?.args } };
            return render(ctx.args, ctx);
        };
        const decorated = decorators.reduce(
            (storyFn, decorator) => (update) =>
                decorator((next) => storyFn({ ...update, ...next }), { ...context, ...update }),
            base
        );

        /** @type {TRendered} */
        let result;
        try {
            result = decorated();
        } catch (error) {
            cleanup().catch(console.error);
            throw error;
        }
        /** @type {string | undefined} */
        let source;
        try {
            source = project.adapter.toSource?.(result, context) || undefined;
        } catch (error) {
            console.error(error);
        }
        return { result, context, source, cleanup };
    };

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
        render: renderStory,
        async run({ canvasElement, args: overrides, globals = {}, viewMode = 'story', play = true, onRendered }) {
            const { result, context, source, cleanup } = renderStory({
                canvasElement,
                args: overrides,
                globals,
                viewMode,
            });
            /** @type {ReturnType<typeof project.adapter.mount>} */
            let unmount;
            try {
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
