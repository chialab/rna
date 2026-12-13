import { sanitize } from '@chialab/vite-plugin-csf';

/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 */

/**
 * An entry, for its page: its id, its type and, for the folders of its sections, its title.
 * @typedef {Pick<IndexEntry, 'id' | 'type'> & { title?: string }} LinkedEntry
 */

/** The separator of the title and of the name in the ids of the entries: `<title>--<name>`. */
const SEPARATOR = '--';

/** The name of the docs page of a component, which is the index of its folder: `<route><title>/`. */
const DOCS_NAME = 'docs';

/**
 * The folder of the pages of a component, with a folder for every section of its title: `interaction/accordion/` for
 * `Interaction/Accordion`. Without a title, the title of its id (`interaction-accordion/`).
 * @param {LinkedEntry} entry
 */
export function titlePage(entry) {
    const segments = (entry.title ?? '')
        .split('/')
        .map((segment) => sanitize(segment))
        .filter(Boolean);
    return `${segments.length ? segments.join('/') : entry.id.split(SEPARATOR)[0]}/`;
}

/**
 * The page of an entry in the route of the site, without the route and the extension: `<title>/index` for the docs page
 * of a component (`<title>--docs`), `<title>/<name>` for a story or another docs page, where the title is the folders
 * of its sections (`titlePage`). The name is the one of its id, `<title>--<name>`.
 * @param {LinkedEntry} entry
 */
export function entryPage(entry) {
    const index = entry.id.indexOf(SEPARATOR);
    const name = index === -1 ? DOCS_NAME : entry.id.slice(index + SEPARATOR.length);
    return `${titlePage(entry)}${entry.type === 'docs' && name === DOCS_NAME ? 'index' : name}`;
}

/**
 * The link of the page of an entry: `<route><title>/` for the docs page of a component, `<route><title>/<name>` for a
 * story or another docs page (`entryPage`).
 * @param {string} route The route of the pages.
 * @param {LinkedEntry} entry
 * @param {string} [extension] The extension of the pages (`.html` without the clean URLs of VitePress).
 */
export function entryLink(route, entry, extension = '') {
    const page = entryPage(entry);
    return page.endsWith('/index') ? `${route}${page.slice(0, -'index'.length)}` : `${route}${page}${extension}`;
}

/** The path of a link of Storybook to an entry: `?path=/docs/<id>` for a docs page, `?path=/story/<id>` for a story. */
const STORYBOOK_PATH = /^\/(?:docs|story)\/([\w-]+)$/;

/**
 * The id of the entry of a link of Storybook (`?path=/docs/forms-button--docs`, `?path=/story/forms-button--primary`),
 * on any page: the links of the docs written for Storybook, and the URLs of a site that was a Storybook before.
 * `undefined` for any other link.
 * @param {string} href
 * @returns {string | undefined}
 */
export function storybookEntry(href) {
    return new URL(href, 'http://localhost').searchParams.get('path')?.match(STORYBOOK_PATH)?.[1];
}
