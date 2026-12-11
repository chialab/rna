/** The project annotations of the stories (`project` option of `@chialab/vite-plugin-csf`). */
declare module 'virtual:csf/project' {
    type ProjectAnnotations = import('@chialab/vite-plugin-csf').ProjectAnnotations;
    export const project: ProjectAnnotations;
}

/** The index of the stories and of the MDX pages (`stories` and `docs` options of `@chialab/vite-plugin-csf`). */
declare module 'virtual:csf/index' {
    type IndexEntry = import('@chialab/vite-plugin-csf').IndexEntry;
    /** The static index of the pages and the stories, read without running them. */
    export const entries: IndexEntry[];
    /** Lazy import of each stories module (and of each MDX page, with `pages`), by its import path. */
    export const importers: Record<string, () => Promise<unknown>>;
    /** Lazy source code of the stories of each stories module (with `sources`): `{ [exportName]: code }`. */
    export const sources: Record<string, () => Promise<{ default: Record<string, string> }>>;
}
