/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 */

/** The separator of the title and of the name in the ids of the entries: `<title>--<name>`. */
const SEPARATOR = '--';

/** The name of the docs page of a component, which is the index of its folder: `<route><title>/`. */
const DOCS_NAME = 'docs';

/**
 * The page of an entry in the route of the site, without the route and the extension: `<title>/index` for the docs page
 * of a component (`<title>--docs`), `<title>/<name>` for a story or another docs page. The ids of the entries are
 * `<title>--<name>`, and neither the title nor the name has `--`.
 * @param {Pick<IndexEntry, 'id' | 'type'>} entry
 */
export function entryPage(entry) {
    const index = entry.id.indexOf(SEPARATOR);
    const title = index === -1 ? entry.id : entry.id.slice(0, index);
    const name = index === -1 ? DOCS_NAME : entry.id.slice(index + SEPARATOR.length);
    return entry.type === 'docs' && name === DOCS_NAME ? `${title}/index` : `${title}/${name}`;
}

/**
 * The folder of the pages of a component in the route of the site: `<title>/`, from the id of one of its entries.
 * @param {string} id
 */
export const titlePage = (id) => `${id.split(SEPARATOR)[0]}/`;

/**
 * The link of the page of an entry: `<route><title>/` for the docs page of a component, `<route><title>/<name>` for a
 * story or another docs page.
 * @param {string} route The route of the pages.
 * @param {Pick<IndexEntry, 'id' | 'type'>} entry
 * @param {string} [extension] The extension of the pages (`.html` without the clean URLs of VitePress).
 */
export function entryLink(route, entry, extension = '') {
    const page = entryPage(entry);
    return page.endsWith('/index') ? `${route}${page.slice(0, -'index'.length)}` : `${route}${page}${extension}`;
}
