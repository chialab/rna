import { isDev, renderDocs } from './docs.js';
import { entryPage } from './links.js';
import { absoluteGlob, indexOf, resolveOptions, siteOptionsOf } from './options.js';
import { pagerOf } from './pager.js';
import { indexPages } from './search.js';

/**
 * @import { SiteOptions } from './options.js'
 * @import { StoriesConfig } from './index.js'
 */

/**
 * The page of a story (`<route><title>/<name>`): `<StoryPage>` shows it, with the title of its component and its name.
 * @param {import('@chialab/vite-plugin-csf').IndexEntry} entry
 */
const storyPage = (entry) =>
    `---\ntitle: ${JSON.stringify(`${entry.title.split('/').at(-1)?.trim()} / ${entry.name}`)}\nlayout: page\naside: false\n---\n\n<StoryPage of="${entry.id}" />\n`;

/**
 * The placeholder of a docs page in the dynamic route, with the links of its footer: the plugin of the site replaces it
 * with the markdown of the page (`docsPage`) when VitePress compiles the page.
 * @param {string} id
 * @param {unknown} pager
 */
const docsPlaceholder = (id, pager) => `<!-- @csf-docs ${JSON.stringify({ id, pager })} -->`;

/**
 * The dynamic route of a site (`<route>[id].paths.js`), with the Vite config of its stories and the options of its
 * plugin: every MDX page, with the blocks of the site
 * (`<route><title>/` for the docs page of a component), and a page for every story (`<route><title>/<name>`). The `id`
 * parameter is the page in the route (`entryPage`), the `entry` one the id of the entry. The docs pages are placeholders
 * that the plugin of the site fills when VitePress compiles
 * them: in dev, a page is rendered only when it is opened; in a build, the render of all of them starts here and goes
 * on while VitePress bundles the site. With the local search of VitePress, the route gives it the render of its pages
 * (`indexPages`): VitePress reads the route before it creates the search, which reads its options once.
 * @param {StoriesConfig} config
 * @param {SiteOptions} [site] The options of the plugin of the site.
 * @returns {{ watch: string[]; paths: () => Promise<{ params: { id: string; entry: string }; content: string }[]> }}
 */
export function routeOf(config, site) {
    const options = resolveOptions(config, site);
    return {
        watch: [...options.docs, ...options.stories].map((glob) => absoluteGlob(options.root, glob)),
        async paths() {
            indexPages(options);
            const { entries } = indexOf(options);
            if (!isDev()) {
                // One build renders the pages with the blocks of the site and plain: the pages of the site and the
                // plain markdown (`docs/<id>.md`) take them from there.
                renderDocs(options).catch(() => {});
            }
            const pager = pagerOf(entries, options);
            return entries.map((entry) => ({
                params: { id: entryPage(entry), entry: entry.id },
                content: entry.type === 'docs' ? docsPlaceholder(entry.id, pager.get(entry.id)) : storyPage(entry),
            }));
        },
    };
}

/**
 * The config of a VitePress site, as VitePress gives it to the files of its dynamic routes (`VITEPRESS_CONFIG`): its
 * Vite config, which extends the one of the stories and has the plugins of the site.
 * @typedef {{ vite?: StoriesConfig }} SiteConfig
 */

/**
 * The dynamic route of every config of a site: a server that restarts resolves its config again.
 * @type {WeakMap<SiteConfig, ReturnType<typeof routeOf>>}
 */
const routes = new WeakMap();

/**
 * The dynamic route of the site that VitePress is resolving (`routeOf`), with the Vite config of the site and the options of
 * its plugin.
 * @param {SiteConfig | undefined} [config]
 * @returns {ReturnType<typeof routeOf>}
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
        route = routeOf(vite, site);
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
