/** The project annotations of the stories (`project` option of `@chialab/vite-plugin-csf`). */
declare module 'virtual:csf/project' {
    type ProjectAnnotations = import('@chialab/vite-plugin-csf').ProjectAnnotations;
    export const project: ProjectAnnotations;
}

/** The index of the MDX pages and the stories modules of a glob (`import { entries } from './*.mdx?csf'`). */
declare module '*?csf' {
    type IndexEntry = import('@chialab/vite-plugin-csf').IndexEntry;
    type ComposedStory = import('@chialab/vite-plugin-csf').ComposedStory;
    type MountedStory = import('@chialab/vite-plugin-csf').MountedStory;
    type MountStoryOptions = import('@chialab/vite-plugin-csf').MountStoryOptions;
    /** The static index of the pages and the stories, read without running them. */
    export const entries: IndexEntry[];
    /** Lazy import of each stories module, by its import path. */
    export const importers: Record<string, () => Promise<unknown>>;
    /** Lazy source code of the stories of each stories module: `{ [exportName]: code }`. */
    export const sources: Record<string, () => Promise<{ default: Record<string, string> }>>;
    /** The entries by the segments of their titles, in the shape of the sidebar of VitePress. */
    export const tree: import('@chialab/vite-plugin-csf/vite').IndexTreeItem[];
    /** The story with the given id, composed with its meta and the project annotations. */
    export function loadStory(id: string): Promise<ComposedStory | undefined>;
    /** Render the story with the given id into an element, with the adapter of the project. */
    export function mountStory(
        id: string,
        canvasElement: HTMLElement,
        options?: MountStoryOptions
    ): Promise<MountedStory>;
}
