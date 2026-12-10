import { lastDocs } from './docs.js';
import { indexOf, resolveOptions } from './options.js';

/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { MarkdownEnv, MarkdownRenderer } from 'vitepress'
 * @import { PreviewOptions } from './options.js'
 */

/**
 * The render of a page for the local search of VitePress (`_render` of its options).
 * @typedef {(src: string, env: MarkdownEnv, md: MarkdownRenderer) => string | Promise<string>} SearchRender
 */

/** @param {string} text */
const escapeMarkdown = (text) => text.replace(/[\\`*_{}[\]<>()#+\-.!|]/g, '\\$&');

/**
 * The searchable markdown of the page of a story: its component and its name, the title of its component and its tags.
 * @param {IndexEntry} entry
 */
const storyMarkdown = (entry) => {
    const segments = entry.title.split('/').map((segment) => segment.trim());
    const text = [`Story of ${segments.join(' / ')}.`, ...entry.tags.map((tag) => `#${tag}`)].join(' ');
    return `# ${escapeMarkdown(`${segments.at(-1)} / ${entry.name}`)}\n\n${escapeMarkdown(text)}\n`;
};

/**
 * The render of the pages for the local search of VitePress (`themeConfig.search.options._render`): the pages of the
 * stories and of the docs are pages of a dynamic route, which the search does not read. The docs pages are searched in
 * their markdown, with the blocks of the site; the pages of the stories by their names, the ones of their components and
 * their tags; the entries with a hidden tag are left out. The other pages are rendered by `render`, or as the search does.
 * @param {PreviewOptions} input The options of the stories, as given to `paths` and to the plugin.
 * @param {SearchRender} [render] The render of the other pages.
 * @returns {SearchRender}
 */
export function searchRender(input, render) {
    const options = resolveOptions(input);
    const page = new RegExp(`^${options.route.replace(/^\//, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^/]+)\\.md$`);
    /** @type {Map<string, IndexEntry> | undefined} The entries by id, indexed once for all the pages. */
    let entries;
    /**
     * The markdown of the docs pages, rendered once: VitePress indexes the pages for the client and again for the
     * server bundle, after the client let the render of the site go.
     * @type {Promise<import('./docs.js').DocsMarkdown> | undefined}
     */
    let docs;
    return async (src, env, md) => {
        const id = env.relativePath?.match(page)?.[1];
        entries ??= new Map(indexOf(options).entries.map((item) => [item.id, item]));
        const entry = id ? entries.get(id) : undefined;
        if (!entry) {
            if (render) {
                return render(src, env, md);
            }
            const html = await md.renderAsync(src, env);
            return env.frontmatter?.search === false ? '' : html;
        }
        // The entries with a hidden tag are not in the sidebar, nor in the search.
        const tags = options.config?.tags ?? {};
        if (entry.tags.some((tag) => tags[tag]?.hidden)) {
            return '';
        }
        if (entry.type === 'docs') {
            docs ??= lastDocs(options);
        }
        const markdown = entry.type === 'story' ? storyMarkdown(entry) : ((await docs)?.site.get(entry.id) ?? '');
        const html = await md.renderAsync(markdown, env);
        return env.frontmatter?.search === false ? '' : html;
    };
}
