import { order, route, tags } from 'virtual:vitepress-plugin-csf/config';

/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { DefaultTheme } from 'vitepress'
 */

/**
 * @typedef {Object} SidebarComponent
 * @property {string} title The whole title, `Interaction/Button`.
 * @property {string} label
 * @property {string[]} tags
 * @property {IndexEntry[]} entries The docs page, then the stories.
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
 * @param {string} a
 * @param {string} b
 */
const compare = (a, b) => {
    const diff = rank(order, a) - rank(order, b);
    return Number.isNaN(diff) || diff === 0 ? a.localeCompare(b) : diff;
};

/** @param {string} text */
const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * The entries of the sidebar, as the indexer lists them: sections (the first segment of the titles), components (the
 * rest of the title) and their entries, the docs page first. The entries with a hidden tag are left out.
 * @param {IndexEntry[]} entries
 * @returns {{ label: string; components: SidebarComponent[] }[]}
 */
export function buildToc(entries) {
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
        .sort(([a], [b]) => compare(a, b))
        .map(([label, items]) => ({ label, components: items.sort((a, b) => compare(a.title, b.title)) }));
}

/**
 * The text of a component in the sidebar, with the badges of its tags.
 * @param {SidebarComponent} component
 */
function componentText(component) {
    const badges = component.tags
        .map((tag) => tags[tag])
        .filter((style) => style?.label)
        .map(
            (style) =>
                // The text of the items of the sidebar is HTML: the markup of a badge of VitePress, not the component.
                `<span class="VPBadge ${style?.type ?? 'info'}">${escapeHtml(String(style?.label))}</span>`
        );
    return [escapeHtml(component.label), ...badges].join(' ');
}

/**
 * The sidebar of VitePress of the entries: a section for the first segment of the titles, a collapsed group for every
 * component, with its docs page and its stories. A docs page alone in its title is a link of its own.
 * @param {IndexEntry[]} entries
 * @returns {DefaultTheme.SidebarItem[]}
 */
export function buildSidebar(entries) {
    return buildToc(entries).map((section) => ({
        text: escapeHtml(section.label),
        items: section.components.map((component) => {
            const [first] = component.entries;
            if (component.entries.length === 1 && first?.type === 'docs') {
                return { text: componentText(component), link: `${route}${first.id}` };
            }
            return {
                text: componentText(component),
                collapsed: true,
                items: component.entries.map((entry) => ({
                    text: escapeHtml(entry.type === 'docs' ? 'Docs' : entry.name),
                    link: `${route}${entry.id}`,
                })),
            };
        }),
    }));
}

/**
 * The entries in the order of the sidebar, for the `[` and `]` shortcuts.
 * @param {IndexEntry[]} entries
 */
export const sidebarEntries = (entries) =>
    buildToc(entries).flatMap((section) => section.components.flatMap((component) => component.entries));
