import type { IndexEntry } from '@chialab/vite-plugin-csf';

/**
 * The title of the page of an entry, from the most to the least specific part, never with the path of its title:
 * `<story> | <category> | <project>` for a story, `<component> Docs | <category> | <project>` for the docs of a
 * component (a page with stories), `<page> | <category> | <project>` for another docs page. The category is left out
 * when the title has none; nested categories are separated in the same way, the innermost first.
 */
export function pageTitle(entry: Pick<IndexEntry, 'type' | 'title' | 'name' | 'related'>, project: string): string {
    const parts = entry.title
        .split('/')
        .map((part) => part.trim())
        .filter(Boolean);
    const page = parts.pop() ?? entry.title;
    const head = entry.type === 'story' ? entry.name : entry.related?.length ? `${page} Docs` : page;
    return [head, ...parts.reverse(), project].filter(Boolean).join(' | ');
}
