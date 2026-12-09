import { hiddenTags, order } from 'virtual:workbench/config';
import type { IndexEntry } from '@chialab/vite-plugin-csf';
import { fuzzyMatch } from '../core/fuzzy.ts';

export interface TocComponent {
    /** Full title, `Interaction/Button`. */
    title: string;
    label: string;
    tags: string[];
    stories: IndexEntry[];
    /** Best fuzzy score of its entries while searching. */
    score: number;
}

export interface TocSection {
    label: string;
    components: TocComponent[];
    score: number;
}

const rank = (list: string[], key: string) => {
    const index = list.indexOf(key);
    return index === -1 ? Number.POSITIVE_INFINITY : index;
};

const compare = (list: string[], a: string, b: string) => {
    const diff = rank(list, a) - rank(list, b);
    return Number.isNaN(diff) || diff === 0 ? a.localeCompare(b) : diff;
};

/** Build the sidebar tree: sections (first title segment) → components (second segment) → stories. */
export function buildToc(entries: IndexEntry[], query = ''): TocSection[] {
    const searching = query.trim().length > 0;
    const components = new Map<string, TocComponent>();

    for (const entry of entries.filter((item) => !item.tags.some((tag) => hiddenTags.includes(tag)))) {
        let score = 0;
        if (searching) {
            const match = fuzzyMatch(query, `${entry.title} ${entry.name}`);
            if (!match) {
                continue;
            }
            score = match.score;
        }
        let component = components.get(entry.title);
        if (!component) {
            const segments = entry.title.split('/').map((segment) => segment.trim());
            component = {
                title: entry.title,
                label: segments.slice(1).join(' / ') || segments[0] || entry.title,
                tags: [],
                stories: [],
                score: 0,
            };
            components.set(entry.title, component);
        }
        component.score = Math.max(component.score, score);
        // The docs page comes first, then the stories.
        if (entry.type === 'docs') {
            component.stories.unshift(entry);
        } else {
            component.stories.push(entry);
        }
        component.tags = [...new Set([...component.tags, ...entry.tags])];
    }

    const sections = new Map<string, TocSection>();
    for (const component of components.values()) {
        const [sectionLabel = component.title] = component.title.split('/').map((segment) => segment.trim());
        let section = sections.get(sectionLabel);
        if (!section) {
            section = { label: sectionLabel, components: [], score: 0 };
            sections.set(sectionLabel, section);
        }
        section.components.push(component);
        section.score = Math.max(section.score, component.score);
    }

    // While searching, the best matches come first; otherwise the configured order.
    const result = [...sections.values()].sort((a, b) =>
        searching ? b.score - a.score : compare(order, a.label, b.label)
    );
    for (const section of result) {
        section.components.sort((a, b) => (searching ? b.score - a.score : compare(order, a.title, b.title)));
    }
    return result;
}

/** The entries in the order of the sidebar, for the `[` and `]` shortcuts. */
export const sidebarEntries = (entries: IndexEntry[]): IndexEntry[] =>
    buildToc(entries).flatMap((section) => section.components.flatMap((component) => component.stories));

/** The home page: the first entry of the sidebar. */
export const home = (entries: IndexEntry[]): IndexEntry | undefined => sidebarEntries(entries)[0];
