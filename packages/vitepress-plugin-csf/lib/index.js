import plugin from './plugin.js';

/**
 * @typedef {import('./options.js').SiteOptions} SiteOptions
 * @typedef {import('./options.js').ResolvedOptions} ResolvedOptions
 * @typedef {import('./options.js').Tag} Tag
 * @typedef {import('./options.js').Tools} Tools
 * @typedef {{ plugins?: import('vite').PluginOption[] }} StoriesConfig The Vite config that has the stories (the
 * plugin of `@chialab/vite-plugin-csf`), which the config of VitePress extends.
 */

/**
 * The stories and the docs of a site, as plugins of its Vite (`vite.plugins` of the config of VitePress, which extends
 * the Vite config that has the plugin of `@chialab/vite-plugin-csf`): the pages show them with the theme of
 * `@chialab/vitepress-plugin-csf/theme`, from the dynamic route of `@chialab/vitepress-plugin-csf/paths`.
 * @param {SiteOptions} [site]
 */
export default function vitepressCsf(site) {
    return plugin(site);
}
