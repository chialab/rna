/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 */

/**
 * The page of the stories in the route of the site (`<route>story`): one page shows every story, by the hash of its
 * address (`<route>story#<id>`). The ids of the entries are `<title>--<name>`: no entry has this id.
 */
export const STORY_PAGE = 'story';

/**
 * The link of the page of an entry: its docs page, or the page of the stories with its id in the hash.
 * @param {string} route The route of the pages.
 * @param {Pick<IndexEntry, 'id' | 'type'>} entry
 * @param {string} [extension] The extension of the pages (`.html` without the clean URLs of VitePress).
 */
export const entryLink = (route, entry, extension = '') =>
    entry.type === 'docs' ? `${route}${entry.id}${extension}` : `${route}${STORY_PAGE}${extension}#${entry.id}`;
