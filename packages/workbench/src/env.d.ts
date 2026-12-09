/// <reference types="vite/client" />
/// <reference types="@chialab/vite-plugin-cem/client" />
/// <reference types="@chialab/vite-plugin-csf/client" />

declare module 'prismjs/components/*.js';

/** The configuration of the workbench, with its defaults (`config-plugin.ts`). */
declare module 'virtual:workbench/config' {
    type ResolvedConfig = import('./options.ts').ResolvedConfig;
    export const title: ResolvedConfig['title'];
    export const version: ResolvedConfig['version'];
    export const commit: ResolvedConfig['commit'];
    export const brand: ResolvedConfig['brand'];
    export const links: ResolvedConfig['links'];
    export const fonts: ResolvedConfig['fonts'];
    export const order: ResolvedConfig['order'];
    export const tags: ResolvedConfig['tags'];
    export const viewports: ResolvedConfig['viewports'];
    export const visions: ResolvedConfig['visions'];
    export const layout: ResolvedConfig['layout'];
    export const globalTypes: ResolvedConfig['globalTypes'];
    export const globalParams: ResolvedConfig['globalParams'];
}

/** The index of the workbench: the stories and the MDX pages (`indexer.ts`). */
declare module 'virtual:workbench/index' {
    type IndexEntry = import('@chialab/vite-plugin-csf').IndexEntry;
    export const entries: IndexEntry[];
    export const importers: Record<string, () => Promise<unknown>>;
    export const sources: Record<string, () => Promise<{ default: Record<string, string> }>>;
}

/** The renderer of the MDX pages (`mdx.render`, or `docs/render.ts`). */
declare module 'virtual:workbench/mdx-render' {
    const render: import('./options.ts').MdxRenderer;
    export default render;
}

/** The element of the docs pages (`docsPage`, or `DocsPage` of `docs/page.tsx`). */
declare module 'virtual:workbench/docs-page' {
    const DocsPage: typeof import('./docs/page.tsx').DocsPage;
    export default DocsPage;
}
