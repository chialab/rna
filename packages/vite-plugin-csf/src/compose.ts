import { storyNameFromExport, toId } from './ids.ts';
import type {
    Args,
    ArgTypes,
    ComponentAnnotations,
    Decorator,
    Parameters,
    ProjectAnnotations,
    StoryAnnotations,
    StoryContext,
} from './types.ts';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/** Deep merge plain objects, arrays and everything else are replaced (same as Storybook parameters). */
export function mergeParameters(...sources: (Parameters | undefined)[]): Parameters {
    const result: Parameters = {};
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

function mergeArgTypes(...sources: (ArgTypes | undefined)[]): ArgTypes {
    return mergeParameters(...sources) as ArgTypes;
}

export interface ComposedStory<TRendered = unknown> {
    id: string;
    title: string;
    name: string;
    component?: string;
    tags: string[];
    args: Args;
    argTypes: ArgTypes;
    parameters: Parameters;
    /** Raw story annotations, for extensions such as `visualRegression`. */
    story: StoryAnnotations<TRendered>;
    /**
     * Run the story lifecycle: render (decorated), mount, play.
     * Returns a cleanup function.
     */
    run(options: {
        canvasElement: HTMLElement;
        args?: Args;
        globals?: Record<string, unknown>;
        viewMode?: 'story' | 'docs';
        play?: boolean;
        /** Called once the story is mounted, before `play` runs. */
        onRendered?: (info: { source?: string }) => void;
    }): Promise<() => Promise<void>>;
}

export function composeStory<TRendered = unknown>(
    exportName: string,
    story: StoryAnnotations<TRendered>,
    meta: ComponentAnnotations<TRendered>,
    project: ProjectAnnotations<TRendered>
): ComposedStory<TRendered> {
    const title = meta.title ?? 'Untitled';
    const name = story.name ?? storyNameFromExport(exportName);
    const id = toId(meta.id ?? title, storyNameFromExport(exportName));
    const tags = [...new Set([...(project.tags ?? []), ...(meta.tags ?? []), ...(story.tags ?? [])])];
    const args: Args = { ...project.args, ...meta.args, ...story.args };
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
            const context: StoryContext<TRendered> = {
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
            };

            if (!render) {
                throw new Error(`Story "${id}" has no render function and the adapter has no default one.`);
            }

            const base = (update?: Partial<StoryContext<TRendered>>) => {
                const ctx = { ...context, ...update, args: { ...context.args, ...update?.args } };
                return render(ctx.args, ctx);
            };
            const decorated = decorators.reduce(
                (storyFn, decorator: Decorator<TRendered>) => (update) =>
                    decorator((next) => storyFn({ ...update, ...next }), {
                        ...context,
                        ...update,
                    } as StoryContext<TRendered>),
                base
            );

            const result = decorated();
            let source: string | undefined;
            try {
                source = project.adapter.toSource?.(result, context) || undefined;
            } catch (error) {
                console.error(error);
            }
            const unmount = project.adapter.mount(result, canvasElement, context);
            onRendered?.({ source });
            if (play && story.play) {
                await story.play(context);
            }

            return async () => {
                await unmount?.();
            };
        },
    };
}

/** Compose all the stories of a CSF module, using the same rules as the indexer. */
export function composeStories<TRendered = unknown>(
    module: { default?: ComponentAnnotations<TRendered> } & Record<string, unknown>,
    project: ProjectAnnotations<TRendered>
): Record<string, ComposedStory<TRendered>> {
    const result: Record<string, ComposedStory<TRendered>> = {};
    const meta = module.default;
    if (!meta) {
        return result;
    }
    for (const [exportName, value] of Object.entries(module)) {
        if (exportName !== 'default' && !exportName.startsWith('__')) {
            result[exportName] = composeStory(exportName, (value ?? {}) as StoryAnnotations<TRendered>, meta, project);
        }
    }
    return result;
}
