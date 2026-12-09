import { type ComposedStory, composeStories } from './compose.ts';
import type { Args, IndexEntry, ProjectAnnotations } from './types.ts';

/** The stories of a project: the `entries` and the `importers` of `virtual:csf/index`. */
export interface StoriesIndex {
    entries: IndexEntry[];
    importers: Record<string, () => Promise<unknown>>;
}

export interface MountStoryOptions {
    /** Args that replace the ones of the story. */
    args?: Args;
    globals?: Record<string, unknown>;
    /** `docs` for a story shown in a page of docs (the default), `story` for a story alone. */
    viewMode?: 'story' | 'docs';
    /** Run the `play` function of the story. Default: `false`. */
    play?: boolean;
}

export interface MountedStory<TRendered = unknown> {
    story: ComposedStory<TRendered>;
    /** The source of the story, as the adapter of the project writes it (`toSource`). */
    source?: string;
    /** Unmount the story from its element. */
    unmount(): Promise<void>;
}

/**
 * The story with the given id, composed with its meta and the project annotations: its stories module is imported
 * only now. `undefined` when the index has no such story.
 */
export async function findStory<TRendered = unknown>(
    id: string,
    index: StoriesIndex,
    project: ProjectAnnotations<TRendered>
): Promise<ComposedStory<TRendered> | undefined> {
    const entry = index.entries.find((item) => item.id === id && item.type === 'story');
    const load = entry && index.importers[entry.importPath];
    if (!load) {
        return undefined;
    }
    const module = (await load()) as Parameters<typeof composeStories<TRendered>>[0];
    const stories = composeStories(module, project);
    return (
        (entry.exportName ? stories[entry.exportName] : undefined) ?? Object.values(stories).find((s) => s.id === id)
    );
}

/**
 * Render the story with the given id into an element, with the adapter of the project: the way to show a story in any
 * page, whatever renders the page (Vue, React, plain DOM…). It throws when the index has no such story.
 */
export async function mountStoryOf<TRendered = unknown>(
    id: string,
    canvasElement: HTMLElement,
    index: StoriesIndex,
    project: ProjectAnnotations<TRendered>,
    options: MountStoryOptions = {}
): Promise<MountedStory<TRendered>> {
    const story = await findStory(id, index, project);
    if (!story) {
        throw new Error(`Unknown story: ${id}`);
    }
    let source: string | undefined;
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
