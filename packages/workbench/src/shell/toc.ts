import { order, tags } from 'virtual:workbench/config';
import type { IndexEntry } from '@chialab/vite-plugin-csf';
import { buildToc as buildTocOf, type TocSection } from '@chialab/vite-plugin-csf/toc';
import { fuzzyMatch } from '../core/fuzzy.ts';

export type { TocComponent, TocSection } from '@chialab/vite-plugin-csf/toc';

/**
 * The sidebar: sections (first title segment) → components (the rest of the title) → entries, in the configured
 * order; while searching, only the entries that match every token of the query, the best matches first.
 */
export function buildToc(entries: IndexEntry[], query = ''): TocSection[] {
    const score = query.trim()
        ? (entry: IndexEntry) => fuzzyMatch(query, `${entry.title} ${entry.name}`)?.score
        : undefined;
    return buildTocOf(entries, { order, tags }, score);
}

/** The entries in the order of the sidebar, for the `[` and `]` shortcuts. */
export const sidebarEntries = (entries: IndexEntry[]): IndexEntry[] =>
    buildToc(entries).flatMap((section) => section.components.flatMap((component) => component.entries));

/** The home page: the first entry of the sidebar. */
export const home = (entries: IndexEntry[]): IndexEntry | undefined => sidebarEntries(entries)[0];
