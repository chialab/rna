import { escapeHtml } from '../utils.ts';
import * as styles from './styles.ts';

/**
 * The ids and the anchors of the headings of a docs page, and its "On this page" list: the same for the page in the
 * browser (`chrome.ts`) and for the prerendered one (`export.ts`), so they are made as markup, without a DOM.
 */

export interface Heading {
    id: string;
    level: 2 | 3;
    text: string;
}

export const slugify = (text: string): string =>
    text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

/** An id for a heading with the given text, unique among the `used` ones (it is added to them). */
export function uniqueId(text: string, used: Set<string>, preferred?: string): string {
    const base = slugify(text) || 'section';
    let id = preferred || base;
    for (let index = 2; used.has(id); index++) {
        id = `${base}-${index}`;
    }
    used.add(id);
    return id;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };

/** The text of some markup (escape it again to write it as markup). */
function textOf(html: string): string {
    // Until no tag is left: removing one can join the pieces of another (`<<b>script>`).
    let text = html;
    for (let previous = ''; previous !== text; ) {
        previous = text;
        text = text.replace(/<[^<>]*>/g, '');
    }
    return text.replace(/[<>]/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, name: string) => ENTITIES[name] as string);
}

/** The link of a heading to itself. */
export const anchorHtml = (id: string): string =>
    `<a class="wb-docs-anchor ${styles.anchor}" href="#${escapeHtml(id)}" aria-label="Link to this section">#</a>`;

/** An `h2` right after the `h1`: the subtitle of the page (its description), not one of its sections. */
const AFTER_TITLE = /<\/h1>\s*$/;

/**
 * Give an id and an anchor to the `h2` and `h3` of some rendered markdown, and list them. The subtitle of the page (an
 * `h2` right after the `h1`) is left as it is: it is not a section.
 */
export function prepareHeadings(html: string): { html: string; headings: Heading[] } {
    const used = new Set<string>();
    const headings: Heading[] = [];
    const result = html.replace(
        /<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g,
        (match: string, level: string, attributes: string, inner: string, offset: number) => {
            if (level === '2' && AFTER_TITLE.test(html.slice(0, offset))) {
                return match;
            }
            const text = textOf(inner).trim();
            const id = uniqueId(text, used, /\sid="([^"]+)"/.exec(attributes)?.[1]);
            headings.push({ id, level: Number(level) as 2 | 3, text });
            const rest = attributes.replace(/\sid="[^"]*"/, '').replace(/\sclass="[^"]*"/, '');
            return `<h${level}${rest} class="${styles.heading}" id="${escapeHtml(id)}">${inner}${anchorHtml(id)}</h${level}>`;
        }
    );
    return { html: result, headings };
}

/** The markup of the "On this page" list: none for less than two headings. */
export function tocHtml(headings: Heading[]): string {
    if (headings.length < 2) {
        return '';
    }
    const items = headings
        .map(
            (heading) =>
                `<li><a class="${heading.level === 3 ? styles.tocSubLink : styles.tocLink}" href="#${escapeHtml(heading.id)}">${escapeHtml(heading.text)}</a></li>`
        )
        .join('');
    return `<p class="${styles.tocTitle}">On this page</p><ul class="${styles.tocList}">${items}</ul>`;
}
