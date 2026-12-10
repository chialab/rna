import { renderDocs } from './docs.js';
import { absoluteGlob, indexOf, resolveOptions } from './options.js';
import { pagerOf, withPager } from './pager.js';
import plugin from './plugin.js';

export { defineConfig, ROUTE, resolveOptions } from './options.js';
export { searchRender } from './search.js';

/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { UserConfig } from 'vitepress'
 */

/**
 * @typedef {import('./options.js').PreviewOptions} PreviewOptions
 * @typedef {import('./options.js').SiteConfig} SiteConfig
 * @typedef {import('./options.js').Tag} Tag
 */

/**
 * The page of a story.
 * @param {IndexEntry} entry
 */
const storyPage = (entry) =>
    `---\ntitle: ${JSON.stringify(`${entry.title.split('/').at(-1)?.trim()} / ${entry.name}`)}\nlayout: page\naside: false\n---\n\n<StoryPage of="${entry.id}" />\n`;

/**
 * The pages of the dynamic route of the site (`<route>[id].paths.js`): the markdown of every MDX page, with the blocks
 * of the site, and a page for every story.
 * @param {PreviewOptions} input
 * @returns {{ watch: string[]; paths: () => Promise<{ params: { id: string }; content: string }[]> }}
 */
export function paths(input) {
    const options = resolveOptions(input);
    return {
        watch: [...options.docs, ...options.stories].map((glob) => absoluteGlob(options.root, glob)),
        async paths() {
            const { entries } = indexOf(options);
            // One build renders the pages with the blocks of the site and plain: the build of the site writes the
            // plain markdown (`docs/<id>.md`) from it.
            const { site } = await renderDocs(options);
            const pager = pagerOf(entries, options);
            return entries.map((entry) => ({
                params: { id: entry.id },
                content:
                    entry.type === 'docs' ? withPager(site.get(entry.id) ?? '', pager.get(entry.id)) : storyPage(entry),
            }));
        },
    };
}

/**
 * The stories and the docs of a site, as plugins of its Vite (`vite.plugins` of the config of VitePress): the pages
 * show them with the theme of `@chialab/vitepress-plugin-csf/theme`, from the dynamic route of `paths`.
 * @param {PreviewOptions} options
 */
export default function vitepressCsf(options) {
    return plugin(resolveOptions(options));
}
