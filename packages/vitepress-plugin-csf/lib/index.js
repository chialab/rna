import { isDev, renderDocs } from './docs.js';
import { STORY_PAGE } from './links.js';
import { absoluteGlob, indexOf, resolveOptions } from './options.js';
import { pagerOf } from './pager.js';
import plugin from './plugin.js';

export { defineConfig, ROUTE, resolveOptions } from './options.js';
export { searchRender } from './search.js';

/**
 * @typedef {import('./options.js').PreviewOptions} PreviewOptions
 * @typedef {import('./options.js').SiteConfig} SiteConfig
 * @typedef {import('./options.js').Tag} Tag
 */

/** The page of the stories (`<route>story`): `<StoryPage>` shows the story of the hash of the address. */
const storyPage = '---\ntitle: Story\nlayout: page\naside: false\n---\n\n<StoryPage />\n';

/**
 * The placeholder of a docs page in the dynamic route, with the links of its footer: the plugin of the site replaces it
 * with the markdown of the page (`docsPage`) when VitePress compiles the page.
 * @param {string} id
 * @param {unknown} pager
 */
export const docsPlaceholder = (id, pager) => `<!-- @csf-docs ${JSON.stringify({ id, pager })} -->`;

/**
 * The pages of the dynamic route of the site (`<route>[id].paths.js`): every MDX page, with the blocks of the site, and
 * the page of the stories (`<route>story`), which shows the story of the hash of its address. The docs pages are placeholders that the plugin of the site fills when VitePress compiles
 * them: in dev, a page is rendered only when it is opened; in a build, the render of all of them starts here and goes
 * on while VitePress bundles the site.
 * @param {PreviewOptions} input
 * @returns {{ watch: string[]; paths: () => Promise<{ params: { id: string }; content: string }[]> }}
 */
export function paths(input) {
    const options = resolveOptions(input);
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
            return [
                ...entries
                    .filter((entry) => entry.type === 'docs')
                    .map((entry) => ({
                        params: { id: entry.id },
                        content: docsPlaceholder(entry.id, pager.get(entry.id)),
                    })),
                ...(entries.some((entry) => entry.type === 'story')
                    ? [{ params: { id: STORY_PAGE }, content: storyPage }]
                    : []),
            ];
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
