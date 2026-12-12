import { isDev, renderDocs } from './docs.js';
import { entryLink, entryPage } from './links.js';
import { absoluteGlob, indexOf, resolveOptions } from './options.js';
import { pagerOf } from './pager.js';
import plugin from './plugin.js';

export { entryLink, entryPage, storybookEntry } from './links.js';
export { ROUTE, resolveOptions } from './options.js';
export { searchRender } from './search.js';

/**
 * @typedef {import('./options.js').SiteOptions} SiteOptions
 * @typedef {import('./options.js').ResolvedOptions} ResolvedOptions
 * @typedef {import('./options.js').Tag} Tag
 * @typedef {import('./options.js').Tools} Tools
 * @typedef {{ plugins?: import('vite').PluginOption[] }} StoriesConfig The Vite config that has the stories (the
 * plugin of `@chialab/vite-plugin-csf`), which the config of VitePress extends.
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
export const docsPlaceholder = (id, pager) => `<!-- @csf-docs ${JSON.stringify({ id, pager })} -->`;

/**
 * The pages of the dynamic route of the site (`<route>[id].paths.js`): every MDX page, with the blocks of the site
 * (`<route><title>/` for the docs page of a component), and a page for every story (`<route><title>/<name>`). The `id`
 * parameter is the page in the route (`entryPage`), the `entry` one the id of the entry. The docs pages are placeholders
 * that the plugin of the site fills when VitePress compiles
 * them: in dev, a page is rendered only when it is opened; in a build, the render of all of them starts here and goes
 * on while VitePress bundles the site.
 * @param {StoriesConfig} config
 * @param {SiteOptions} [site] The options of the plugin of the site.
 * @returns {{ watch: string[]; paths: () => Promise<{ params: { id: string; entry: string }; content: string }[]> }}
 */
export function paths(config, site) {
    const options = resolveOptions(config, site);
    return {
        watch: [...options.docs, ...options.stories].map((glob) => absoluteGlob(options.root, glob)),
        async paths() {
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
 * The links of the pages of the entries of a site, by the id of the entry (`entryLink`): to rewrite the links of a site
 * that name the entries by their id. Read once: the entries added later are not in it.
 * @param {StoriesConfig} config
 * @param {SiteOptions} [site] The options of the plugin of the site.
 * @returns {Map<string, string>}
 */
export function entryLinks(config, site) {
    const options = resolveOptions(config, site);
    return new Map(indexOf(options).entries.map((entry) => [entry.id, entryLink(options.route, entry)]));
}

/**
 * The files of the pages of the stories, from the source folder of the site (`components/forms/button/primary.md`): the
 * pages for `ignoreFiles` of `vitepress-plugin-llms`, which has the markdown of the docs pages only. Read once: the
 * stories added later are not in it.
 * @param {StoriesConfig} config
 * @param {SiteOptions} [site] The options of the plugin of the site.
 * @returns {string[]}
 */
export function storyFiles(config, site) {
    const options = resolveOptions(config, site);
    const route = options.route.replace(/^\//, '');
    return indexOf(options)
        .entries.filter((entry) => entry.type === 'story')
        .map((entry) => `${route}${entryPage(entry)}.md`);
}

/**
 * The stories and the docs of a site, as plugins of its Vite (`vite.plugins` of the config of VitePress, which extends
 * the Vite config that has the plugin of `@chialab/vite-plugin-csf`): the pages show them with the theme of
 * `@chialab/vitepress-plugin-csf/theme`, from the dynamic route of `paths`.
 * @param {SiteOptions} [site]
 */
export default function vitepressCsf(site) {
    return plugin(site);
}
