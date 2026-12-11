import { buildToc } from '@chialab/vite-plugin-csf/toc';
import { entryLink } from './links.js';
import { resolveConfig } from './options.js';

/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { ResolvedOptions } from './options.js'
 */

/**
 * A link of the footer of a page of VitePress.
 * @typedef {{ text: string; link: string }} PagerLink
 */

/**
 * The links of the footer of a docs page (`prev` and `next` of VitePress): the previous and the next component, in the
 * order of the sidebar, and not the stories of the component of the page. `false` for none.
 * @param {IndexEntry[]} entries
 * @param {ResolvedOptions} options
 * @returns {Map<string, { prev: PagerLink | false; next: PagerLink | false }>} By the id of the docs page.
 */
export function pagerOf(entries, options) {
    const components = buildToc(entries, resolveConfig(options.config)).flatMap((section) => section.components);
    /** @param {number} index @returns {PagerLink | false} */
    const linkOf = (index) => {
        const component = components[index];
        const [first] = component?.entries ?? [];
        return component && first ? { text: component.label, link: entryLink(options.route, first) } : false;
    };
    return new Map(
        components.flatMap((component, index) =>
            component.entries
                .filter((entry) => entry.type === 'docs')
                .map((entry) => [entry.id, { prev: linkOf(index - 1), next: linkOf(index + 1) }])
        )
    );
}

const FRONTMATTER = /^---\n([\s\S]*?)\n?---\n/;

/**
 * A docs page with the links of its footer in its front matter, unless the page sets them itself.
 * @param {string} markdown
 * @param {{ prev: PagerLink | false; next: PagerLink | false }} [pager]
 */
export function withPager(markdown, pager) {
    if (!pager) {
        return markdown;
    }
    const [, frontmatter = ''] = markdown.match(FRONTMATTER) ?? [];
    const lines = Object.entries(pager)
        .filter(([key]) => !new RegExp(`^${key}:`, 'm').test(frontmatter))
        .map(([key, link]) => `${key}: ${JSON.stringify(link)}`);
    if (!lines.length) {
        return markdown;
    }
    const body = FRONTMATTER.test(markdown) ? markdown.replace(FRONTMATTER, '') : markdown;
    return `---\n${[frontmatter, ...lines].filter(Boolean).join('\n')}\n---\n${body}`;
}
