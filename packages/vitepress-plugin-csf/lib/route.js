import { paths } from './index.js';
import { siteOptionsOf } from './options.js';

/**
 * @import { StoriesConfig } from './index.js'
 */

/**
 * The config of a VitePress site, as VitePress gives it to the files of its dynamic routes (`VITEPRESS_CONFIG`): its
 * Vite config, which extends the one of the stories and has the plugins of the site.
 * @typedef {{ vite?: StoriesConfig }} SiteConfig
 */

/**
 * The dynamic route of every config of a site: a server that restarts resolves its config again.
 * @type {WeakMap<SiteConfig, ReturnType<typeof paths>>}
 */
const routes = new WeakMap();

/**
 * The dynamic route of the site that VitePress is resolving: `paths` with the Vite config of the site and the options of
 * its plugin.
 * @param {SiteConfig | undefined} [config]
 * @returns {ReturnType<typeof paths>}
 */
export function siteRoute(config = /** @type {any} */ (globalThis).VITEPRESS_CONFIG) {
    if (!config) {
        throw new Error('The dynamic route of the stories is read by VitePress, with the config of its site.');
    }
    let route = routes.get(config);
    if (!route) {
        const vite = config.vite ?? {};
        const site = siteOptionsOf(vite.plugins);
        if (!site) {
            throw new Error('The Vite config of the site has no plugin of @chialab/vitepress-plugin-csf.');
        }
        route = paths(vite, site);
        routes.set(config, route);
    }
    return route;
}

/**
 * The dynamic route of the pages of the stories and of the docs, for the `[id].paths.js` file of the route:
 * `export { default } from '@chialab/vitepress-plugin-csf/paths'`. It reads the Vite config of the site and the options
 * of its plugin from the config that VitePress is resolving, when VitePress reads the route: the module is loaded once,
 * and a server that restarts resolves the config again.
 */
export default {
    get watch() {
        return siteRoute().watch;
    },
    paths() {
        return siteRoute().paths();
    },
};
