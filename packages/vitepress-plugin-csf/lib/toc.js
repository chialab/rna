/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { TagOptions } from '@chialab/vite-plugin-csf/config'
 */

/**
 * @typedef {Object} SidebarComponent
 * @property {string} title The whole title, `Interaction/Button`.
 * @property {string} label
 * @property {string[]} tags
 * @property {IndexEntry[]} entries The docs page, then the stories.
 */

/**
 * @typedef {{ order?: string[]; tags?: Record<string, TagOptions & { hidden?: boolean }> }} TocConfig
 */

/**
 * @param {string[]} list
 * @param {string} key
 */
const rank = (list, key) => {
    const index = list.indexOf(key);
    return index === -1 ? Number.POSITIVE_INFINITY : index;
};

/**
 * The configured order (`order`), then the alphabetical one.
 * @param {string[]} order
 * @param {string} a
 * @param {string} b
 */
const compare = (order, a, b) => {
    const diff = rank(order, a) - rank(order, b);
    return Number.isNaN(diff) || diff === 0 ? a.localeCompare(b) : diff;
};

/**
 * The entries of the sidebar, as the indexer lists them: sections (the first segment of the titles), components (the
 * rest of the title) and their entries, the docs page first. The entries with a hidden tag are left out.
 * @param {IndexEntry[]} entries
 * @param {TocConfig} [config] The order and the tags of the configuration.
 * @returns {{ label: string; components: SidebarComponent[] }[]}
 */
export function buildToc(entries, { order = [], tags = {} } = {}) {
    /** @type {Map<string, SidebarComponent>} */
    const components = new Map();
    for (const entry of entries.filter((item) => !item.tags.some((tag) => tags[tag]?.hidden))) {
        let component = components.get(entry.title);
        if (!component) {
            const segments = entry.title.split('/').map((segment) => segment.trim());
            component = {
                title: entry.title,
                label: segments.slice(1).join(' / ') || segments[0] || entry.title,
                tags: [],
                entries: [],
            };
            components.set(entry.title, component);
        }
        if (entry.type === 'docs') {
            component.entries.unshift(entry);
        } else {
            component.entries.push(entry);
        }
        component.tags = [...new Set([...component.tags, ...entry.tags])];
    }
    /** @type {Map<string, SidebarComponent[]>} */
    const sections = Map.groupBy(
        components.values(),
        (component) => component.title.split('/')[0]?.trim() ?? component.title
    );
    return [...sections]
        .sort(([a], [b]) => compare(order, a, b))
        .map(([label, items]) => ({ label, components: items.sort((a, b) => compare(order, a.title, b.title)) }));
}
