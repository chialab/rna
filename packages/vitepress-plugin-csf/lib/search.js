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
 * The headings of a markdown document, outside of its code blocks, as bold text.
 * @param {string} markdown
 */
function headingsAsText(markdown) {
    /** @type {string | undefined} */
    let fence;
    return markdown
        .split('\n')
        .map((line) => {
            const open = line.match(FENCE)?.[1];
            if (open && (!fence || (open[0] === fence[0] && open.length >= fence.length))) {
                fence = fence ? undefined : open;
                return line;
            }
            const text = fence ? undefined : line.match(HEADING)?.[2];
            return text === undefined ? line : `**${text}**`;
        })
        .join('\n');
}

/**
 * The markdown of a docs page to search: the one of the page, with its content for the machines (`<llm-only>`: the
 * sources of the stories), whose headings, which the page does not have, are bold text of the section before them: the
 * results link to the sections of the page.
 * @param {string} page The markdown of the page of the site.
 */
export const searchMarkdown = (page) =>
    page.replace(/<llm-only>([\s\S]*?)<\/llm-only>/g, (_, content) => headingsAsText(content));

/** @param {string} text */
const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * A markdown document with its code blocks as HTML blocks of plain text: the search reads their text, which the
 * highlight of every block, and its markup, would only make longer to render and to split in sections.
 * @param {string} markdown
 */
export function plainCode(markdown) {
    /** @type {string[]} */
    const lines = [];
    /** @type {{ mark: string; indent: string; code: string[] } | undefined} */
    let block;
    for (const line of markdown.split('\n')) {
        const open = line.match(FENCE)?.[1];
        if (!block) {
            if (open) {
                block = { mark: open, indent: line.slice(0, line.indexOf(open)), code: [] };
            } else {
                lines.push(line);
            }
        } else if (
            open &&
            open[0] === block.mark[0] &&
            open.length >= block.mark.length &&
            !line.trim().slice(open.length)
        ) {
            lines.push(`${block.indent}<pre>${escapeHtml(block.code.join('\n'))}</pre>`);
            block = undefined;
        } else {
            block.code.push(line);
        }
    }
    if (block) {
        // A block that is never closed goes on to the end of the document.
        lines.push(`${block.indent}<pre>${escapeHtml(block.code.join('\n'))}</pre>`);
    }
    return lines.join('\n');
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
 * their markdown, with the sources of the stories and the API of the elements (`searchMarkdown`), and in the dev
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
     * The markdown of the docs pages of the last build.
     * @type {Promise<import('./docs.js').DocsMarkdown> | undefined}
     */
    let docs;
    /**
     * The HTML of the pages of the stories, by page, in a build of the docs (`docs`): VitePress indexes the pages for
     * the client bundle and again for the server one, which waits for it.
     * @type {Map<string, Promise<string>>}
     */
    const built = new Map();
    /** @type {(...args: Parameters<SearchRender>) => Promise<string>} */
    const renderPage = async (src, env, md) => {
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
            markdown = searchMarkdown((await docs)?.get(entry.id) ?? '');
        }
        const html = await md.renderAsync(plainCode(markdown), env);
        return env.frontmatter?.search === false ? '' : html;
    };
    return (src, env, md) => {
        const id = env.relativePath?.match(page)?.[1];
        if (!id || isDev()) {
            return renderPage(src, env, md);
        }
        // A new build renders the docs again: the pages are indexed again.
        const current = lastDocs(options);
        if (current !== docs) {
            docs = current;
            built.clear();
        }
        let html = built.get(id);
        if (!html) {
            html = Promise.resolve(renderPage(src, env, md));
            built.set(id, html);
            html.catch(() => built.delete(id));
        }
        return html;
    };
}
