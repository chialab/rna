import type { IndexEntry } from '@chialab/vite-plugin-csf';

/** An MDX page in the index of the workbench. */
export interface DocsEntry extends Omit<IndexEntry, 'type'> {
    type: 'docs';
    /** The import paths of the modules of stories the page refers to (`import * as Stories from ...`). */
    related?: string[];
}

/** An entry of the index of the workbench: a story of `@chialab/vite-plugin-csf`, or an MDX page. */
export type Entry = IndexEntry | DocsEntry;
