/**
 * What the site shows of the stories, with its defaults: the index and the globals of the plugin of
 * `@chialab/vite-plugin-csf`, the tools and the presets of the plugin of the site.
 */
declare module 'virtual:vitepress-plugin-csf/config' {
    type Options = import('./lib/options').ResolvedOptions;

    export const order: Options['order'];
    export const tags: Options['tags'];
    export const viewports: Options['viewports'];
    export const visions: Options['visions'];
    export const globalTypes: Options['globalTypes'];
    export const globalParams: Options['globalParams'];
    export const tools: Options['tools'];
    export const route: string;
}

/** The stylesheet of the stories (`theme` option of `@chialab/vitepress-plugin-csf`). */
declare module 'virtual:vitepress-plugin-csf/theme.css';
