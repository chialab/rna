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
    export const hiddenTags: ResolvedConfig['hiddenTags'];
    export const viewports: ResolvedConfig['viewports'];
    export const visions: ResolvedConfig['visions'];
    export const layout: ResolvedConfig['layout'];
    export const globalTypes: ResolvedConfig['globalTypes'];
    export const globalParams: ResolvedConfig['globalParams'];
}
