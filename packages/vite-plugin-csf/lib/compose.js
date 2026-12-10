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
 * @property {(info: { source?: string; args: Args }) => void} [onRendered] Called once the story is mounted, before `play`
 * runs, and again after every `update` of the run, with the args it rendered with.
 */

/**
 * A run of a story: the function that unmounts it, which can also render it again with other args.
 * @typedef {(() => Promise<void>) & { update: (args?: Args) => Promise<void> }} StoryRun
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
 * @property {(options: RunOptions) => Promise<StoryRun>} run Run the story lifecycle: render (decorated), mount, play.
 * Returns a cleanup function, whose `update` renders the story again with other args (which replace the ones of the
 * run): in place with the `update` of the adapter, otherwise unmounted and mounted again. `play` does not run again.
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
 * The tags of a story, from the ones of the project, of the meta and of the story, in this order (same as Storybook's
 * `combineTags`): a `!tag` removes the `tag` that comes before it, and it is not a tag itself.
 * @param {(string[] | undefined)[]} sources
 * @returns {string[]}
 */
export function combineTags(...sources) {
    /** @type {Set<string>} */
    const tags = new Set();
    for (const tag of sources.flatMap((source) => source ?? [])) {
        if (tag.startsWith('!')) {
            tags.delete(tag.slice(1));
        } else {
            tags.add(tag);
        }
    }
    return [...tags];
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
    const tags = combineTags(project.tags, meta.tags, story.tags);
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
    const render = story.render ?? meta.render ?? project.render ?? project.adapter?.render;

    /**
     * @param {RenderOptions} [options]
     * @returns {RenderedStory<TRendered>}
     */
    const renderStory = ({ canvasElement, args: overrides, globals = {}, viewMode = 'story' } = {}) => {
        if (!project.adapter) {
            throw new Error(`Story "${id}" cannot be rendered: the project annotations have no adapter.`);
        }
        if (!render) {
            throw new Error(`Story "${id}" has no render function and the adapter has no default one.`);
        }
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

        // One context for the decorators and the render, as Storybook's `decorateStory` does: the updates that a
        // decorator gives to its `storyFn` accumulate in it, so the inner decorators and the render get the same
        // context, also when a decorator calls its `storyFn` again. The `args` of an update are merged with the args,
        // not a replacement of them.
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

        /** @type {TRendered} */
        let result;
        try {
            result = decorated(context);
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
            let rendered = renderStory({ canvasElement, args: overrides, globals, viewMode });
            /** @type {ReturnType<typeof project.adapter.mount>} */
            let unmount;
            try {
                unmount = project.adapter.mount(rendered.result, canvasElement, rendered.context);
                onRendered?.({ source: rendered.source, args: rendered.context.args });
            } catch (error) {
                // What the decorators registered is cleaned up when the story does not get mounted, too.
                await rendered.cleanup();
                throw error;
            }
            if (play && story.play) {
                await story.play(rendered.context);
            }

            return Object.assign(
                async () => {
                    await unmount?.();
                    await rendered.cleanup();
                },
                {
                    /** @param {Args} [overrides] */
                    async update(overrides) {
                        const next = renderStory({ canvasElement, args: overrides, globals, viewMode });
                        try {
                            if (project.adapter.update) {
                                project.adapter.update(next.result, canvasElement, next.context);
                            } else {
                                await unmount?.();
                                unmount = project.adapter.mount(next.result, canvasElement, next.context);
                            }
                            onRendered?.({ source: next.source, args: next.context.args });
                        } catch (error) {
                            await next.cleanup();
                            throw error;
                        }
                        // The story is now the one of the new render: what the previous render registered is cleaned up.
                        const previous = rendered;
                        rendered = next;
                        await previous.cleanup();
                    },
                }
            );
        },
    };
}

/**
 * @param {string} exportName
 * @param {string[] | RegExp} names
 * @returns {boolean}
 */
const matches = (exportName, names) =>
    Array.isArray(names) ? names.includes(exportName) : new RegExp(names).test(exportName);

/**
 * Whether a named export of a CSF module is a story, by the `includeStories` and `excludeStories` of the meta (same
 * as Storybook's `isExportStory`). The exports that start with `__` (`__namedExportsOrder`) are never stories.
 * @param {string} exportName
 * @param {Pick<ComponentAnnotations, 'includeStories' | 'excludeStories'>} meta
 * @returns {boolean}
 */
export function isExportStory(exportName, { includeStories, excludeStories }) {
    return (
        exportName !== 'default' &&
        !exportName.startsWith('__') &&
        (!includeStories || matches(exportName, includeStories)) &&
        (!excludeStories || !matches(exportName, excludeStories))
    );
}

/**
 * Sort the names of the exports of a module by its `__namedExportsOrder`: the listed ones first, in its order, then the
 * others in their own order.
 * @param {string[]} exportNames
 * @param {unknown} order
 * @returns {string[]}
 */
export function sortExports(exportNames, order) {
    if (!Array.isArray(order)) {
        return exportNames;
    }
    const listed = order.filter((name) => exportNames.includes(name));
    return [...new Set([...listed, ...exportNames])];
}

/**
 * Compose all the stories of a CSF module, using the same rules as the indexer: the stories are the named exports
 * allowed by `includeStories` and `excludeStories` of the meta, sorted by `__namedExportsOrder` when the module has it.
 * Without it, the order is the one of the keys of the module: alphabetical for a module namespace, so the stories
 * follow the order of the source only with `__namedExportsOrder` (the order of the index is the one of the source).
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
    for (const exportName of sortExports(Object.keys(module), module.__namedExportsOrder)) {
        // The meta is not a story, also when it is a named export too (`export const meta = {}; export default meta;`).
        if (isExportStory(exportName, meta) && module[exportName] !== meta) {
            result[exportName] = composeStory(
                exportName,
                /** @type {StoryAnnotations<TRendered>} */ (module[exportName] ?? {}),
                meta,
                project
            );
        }
    }
    return result;
}
