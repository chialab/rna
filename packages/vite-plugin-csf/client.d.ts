/** The stories of the project (`virtual:csf/index` of `@chialab/vite-plugin-csf`). */
declare module 'virtual:csf/index' {
    type IndexEntry = import('@chialab/vite-plugin-csf').IndexEntry;
    export const entries: IndexEntry[];
    export const importers: Record<string, () => Promise<unknown>>;
    /** Lazy source code of the stories of each stories module: `{ [exportName]: code }`. */
    export const sources: Record<string, () => Promise<{ default: Record<string, string> }>>;
}

/** The project annotations of the stories (`project` option of `@chialab/vite-plugin-csf`). */
declare module 'virtual:csf/project' {
    type ProjectAnnotations = import('@chialab/vite-plugin-csf').ProjectAnnotations;
    export const project: ProjectAnnotations;
}
