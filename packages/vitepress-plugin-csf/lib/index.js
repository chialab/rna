import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPages } from '@chialab/vite-plugin-csf/markdown';
import { normalizePath } from 'vite';
import { indexOf, markdownPlugins, resolveOptions } from './options.js';
import plugin from './plugin.js';

export { defineConfig, ROUTE, resolveOptions } from './options.js';

/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { UserConfig } from 'vitepress'
 */

/**
 * @typedef {import('./options.js').PreviewOptions} PreviewOptions
 * @typedef {import('./options.js').SiteConfig} SiteConfig
 * @typedef {import('./options.js').Tag} Tag
 */

/** The markdown blocks of the pages of the site (`markdown.js`). */
const BLOCKS = normalizePath(fileURLToPath(new URL('./markdown.js', import.meta.url)));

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
        watch: [...options.docs, ...options.stories].map((glob) => normalizePath(resolve(options.root, glob))),
        async paths() {
            const { entries } = indexOf(options);
            const docs = entries.filter((entry) => entry.type === 'docs');
            const markdown = docs.length
                ? await renderPages({
                      root: options.root,
                      input: Object.fromEntries(docs.map((entry) => [entry.id, entry.importPath.slice(1)])),
                      blocks: options.blocks,
                      components: BLOCKS,
                      plugins: markdownPlugins(options),
                  })
                : new Map();
            return entries.map((entry) => ({
                params: { id: entry.id },
                content:
                    entry.type === 'docs'
                        ? (markdown.get(normalizePath(resolve(options.root, entry.importPath.slice(1)))) ?? '')
                        : storyPage(entry),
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
