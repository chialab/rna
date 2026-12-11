import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { isDev, lastDocs } from './docs.js';
import { STORY_PAGE } from './links.js';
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
 * The searchable markdown of a story in the page of the stories: a section with its component and its name, whose
 * anchor is its id (the results link to `<route>story#<id>`), with the title of its component and its tags.
 * @param {IndexEntry} entry
 */
const storyMarkdown = (entry) => {
    const segments = entry.title.split('/').map((segment) => segment.trim());
    const text = [`Story of ${segments.join(' / ')}.`, ...entry.tags.map((tag) => `#${tag}`)].join(' ');
    return `## ${escapeMarkdown(`${segments.at(-1)} / ${entry.name}`)} {#${entry.id}}\n\n${escapeMarkdown(text)}\n`;
};

/** An ATX heading of markdown: its marks and its text. */
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
/** The fence that opens or closes a code block. */
const FENCE = /^\s*(`{3,}|~{3,})/;

/**
 * The headings of a markdown document, by their text, outside of its code blocks.
 * @param {string} markdown
 * @param {(line: string, text: string) => string} [map] Replaces a heading line.
 */
function eachHeading(markdown, map) {
    /** @type {Set<string>} */
    const texts = new Set();
    /** @type {string | undefined} */
    let fence;
    const lines = markdown.split('\n').map((line) => {
        const open = line.match(FENCE)?.[1];
        if (open && (!fence || (open[0] === fence[0] && open.length >= fence.length))) {
            fence = fence ? undefined : open;
            return line;
        }
        const text = fence ? undefined : line.match(HEADING)?.[2];
        if (text === undefined) {
            return line;
        }
        texts.add(text);
        return map ? map(line, text) : line;
    });
    return { texts, markdown: lines.join('\n') };
}

/**
 * The markdown of a docs page to search: the plain one, with the content that the blocks of the page render in the
 * browser (the sources of the stories, the API of the elements). Its headings that the page does not have (the tabs of
 * a code group, the sections of the API) are bold text, part of the section before them: the results link to the
 * sections of the page.
 * @param {string} plain The plain markdown of the page.
 * @param {string} site The markdown of the page of the site.
 */
export function searchMarkdown(plain, site) {
    const { texts } = eachHeading(site);
    return eachHeading(plain, (line, text) => (texts.has(text) ? line : `**${text}**`)).markdown;
}

/** The lines of the modules of an MDX page: its imports and its exports. */
const MODULE_LINE = /^(import|export)\s.*$/gm;
/** The blocks of an MDX page, `<Canvas of={Primary} />`, and its comments, `{/* … *\/}`. */
const MDX_NODE = /<[A-Z][\w.]*(?:\s[^>]*)?\/>|<\/?[A-Z][\w.]*(?:\s[^>]*)?>|\{\/\*[\s\S]*?\*\/\}/g;

/**
 * The markdown of a docs page to search in the dev server: its MDX source without its imports, its exports and its
 * blocks. The render of every page, with the sources of the stories and the API of the elements, would keep the index,
 * and the search with it, waiting for seconds.
 * @param {string} source
 */
export const sourceMarkdown = (source) => source.replace(MODULE_LINE, '').replace(MDX_NODE, '');

/**
 * The render of the pages for the local search of VitePress (`themeConfig.search.options._render`): the pages of the
 * stories and of the docs are pages of a dynamic route, which the search does not read. The docs pages are searched in
 * their plain markdown, with the sources of the stories and the API of the elements (`searchMarkdown`), and in the dev
 * server in their MDX source, which needs no render (`sourceMarkdown`); the page of
 * the stories has a section for every story, found by its name, the one of its component and its tags; the entries
 * with a hidden tag are left out.
 * The other pages are rendered by `render`, or as the search does.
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
        // The entries with a hidden tag are not in the sidebar, nor in the search.
        const tags = options.config?.tags ?? {};
        /** @param {IndexEntry} item */
        const hidden = (item) => item.tags.some((tag) => tags[tag]?.hidden);
        if (id === STORY_PAGE) {
            const stories = [...entries.values()].filter((item) => item.type === 'story' && !hidden(item));
            return md.renderAsync(stories.map(storyMarkdown).join('\n'), env);
        }
        const entry = id ? entries.get(id) : undefined;
        if (!entry) {
            if (render) {
                return render(src, env, md);
            }
            const html = await md.renderAsync(src, env);
            return env.frontmatter?.search === false ? '' : html;
        }
        if (hidden(entry) || entry.type !== 'docs') {
            return '';
        }
        /** @type {string} */
        let markdown;
        if (isDev()) {
            markdown = sourceMarkdown(await readFile(resolve(options.root, entry.importPath.slice(1)), 'utf-8'));
        } else {
            docs ??= lastDocs(options);
            const rendered = await docs;
            markdown = searchMarkdown(rendered?.plain.get(entry.id) ?? '', rendered?.site.get(entry.id) ?? '');
        }
        const html = await md.renderAsync(markdown, env);
        return env.frontmatter?.search === false ? '' : html;
    };
}
