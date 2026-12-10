/** The configuration of the stories navigator, with its defaults (`config` option of `@chialab/vitepress-plugin-csf`). */
declare module 'virtual:vitepress-plugin-csf/config' {
    type SiteConfig = Required<import('./lib/options').SiteConfig>;

    export const order: SiteConfig['order'];
    export const tags: SiteConfig['tags'];
    export const viewports: SiteConfig['viewports'];
    export const visions: SiteConfig['visions'];
    export const globalTypes: SiteConfig['globalTypes'];
    export const globalParams: SiteConfig['globalParams'];
    export const route: string;
    export const tests: boolean;
}

/** The entries of the stories and of the docs of the site. */
declare module 'virtual:vitepress-plugin-csf/index' {
    type IndexEntry = import('@chialab/vite-plugin-csf').IndexEntry;
    export const entries: IndexEntry[];
    export const importers: Record<string, () => Promise<unknown>>;
}

/** The stylesheet of the stories (`theme` option of `@chialab/vitepress-plugin-csf`). */
declare module 'virtual:vitepress-plugin-csf/theme.css';
