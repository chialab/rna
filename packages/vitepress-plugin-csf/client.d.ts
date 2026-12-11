/** The configuration of the stories navigator, with its defaults (`config` option of `@chialab/vitepress-plugin-csf`). */
declare module 'virtual:vitepress-plugin-csf/config' {
    type SiteConfig = Required<import('./lib/options').SiteConfig>;

    export const order: SiteConfig['order'];
    export const tags: SiteConfig['tags'];
    export const viewports: SiteConfig['viewports'];
    export const visions: SiteConfig['visions'];
    export const globalTypes: SiteConfig['globalTypes'];
    export const globalParams: SiteConfig['globalParams'];
    export const tools: SiteConfig['tools'];
    export const route: string;
    export const tests: boolean;
}

/** The stylesheet of the stories (`theme` option of `@chialab/vitepress-plugin-csf`). */
declare module 'virtual:vitepress-plugin-csf/theme.css';
