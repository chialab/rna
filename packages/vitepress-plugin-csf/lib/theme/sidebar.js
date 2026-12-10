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
 * The prefix of the ids of the entries of a component: the ids are `<title>--<name>`.
 * @param {SidebarComponent} component
 */
const prefixOf = (component) => `${component.entries[0]?.id.split('--')[0]}--`;

/**
 * The item of a component: a link to its first entry, or, when it is open, a group with its docs page and its stories.
 * A docs page alone in its title is a link of its own.
 * @param {SidebarComponent} component
 * @param {SidebarComponent} [open]
 * @returns {DefaultTheme.SidebarItem}
 */
function componentItem(component, open) {
    const [first] = component.entries;
    if (component !== open || (component.entries.length === 1 && first?.type === 'docs')) {
        return { text: componentText(component), link: `${route}${first?.id}` };
    }
    return {
        text: componentText(component),
        collapsed: false,
        items: component.entries.map((entry) => ({
            text: escapeHtml(entry.type === 'docs' ? 'Docs' : entry.name),
            link: `${route}${entry.id}`,
        })),
    };
}

/**
 * Whether a section is a component alone, with the same title (`Home`): the component takes the place of the section.
 * @param {{ label: string; components: SidebarComponent[] }} section
 */
const isComponentAlone = (section) => section.components.length === 1 && !section.components[0]?.title.includes('/');

/**
 * The sidebar of VitePress of the entries, with the given component open: a section for the first segment of the
 * titles, and an item for every component (`componentItem`). A section that is a component alone is the item of the
 * component, not a section with the same name.
 * @param {{ label: string; components: SidebarComponent[] }[]} toc
 * @param {SidebarComponent} [open]
 * @returns {DefaultTheme.SidebarItem[]}
 */
const sidebarOf = (toc, open) =>
    toc.map((section) =>
        isComponentAlone(section)
            ? componentItem(/** @type {SidebarComponent} */ (section.components[0]), open)
            : {
                  text: escapeHtml(section.label),
                  items: section.components.map((component) => componentItem(component, open)),
              }
    );

/**
 * The sidebars of VitePress of the entries, by path: the pages of a component (`<route><title>--`) have the sidebar with
 * the component open, the other pages the one with every component closed. Every page renders its sidebar, also in
 * the build: the stories of the other components are not in it, or every page would carry all the stories of the site.
 * @param {IndexEntry[]} entries
 * @returns {DefaultTheme.SidebarMulti}
 */
export function buildSidebar(entries) {
    const toc = buildToc(entries);
    const closed = sidebarOf(toc);
    /** @type {DefaultTheme.SidebarMulti} */
    const sidebar = {};
    for (const component of toc.flatMap((section) => section.components)) {
        sidebar[`${route}${prefixOf(component)}`] = sidebarOf(toc, component);
    }
    // VitePress takes the first path that matches among the ones with the most segments, in this order.
    sidebar[route] = closed;
    sidebar['/'] = closed;
    return sidebar;
}

/**
 * The sidebars that the pages are rendered with, in the build and before the site starts in the browser: only the
 * section of the component of the page, with the component open, or the sections alone in the other pages. The site
 * then shows the whole sidebar (`buildSidebar`): the pages do not carry the links of the whole site in their HTML.
 * @param {IndexEntry[]} entries
 * @returns {DefaultTheme.SidebarMulti}
 */
export function buildInitialSidebar(entries) {
    const toc = buildToc(entries);
    /** @type {DefaultTheme.SidebarMulti} */
    const sidebar = {};
    for (const section of toc) {
        for (const component of section.components) {
            const [current] = sidebarOf([{ ...section, components: [component] }], component);
            sidebar[`${route}${prefixOf(component)}`] = current ? [current] : [];
        }
    }
    const sections = toc.map((section) => ({
        text: escapeHtml(section.label),
        link: `${route}${section.components[0]?.entries[0]?.id}`,
    }));
    sidebar[route] = sections;
    sidebar['/'] = sections;
    return sidebar;
}

/**
 * The entries in the order of the sidebar, for the `[` and `]` shortcuts.
 * @param {IndexEntry[]} entries
 */
export const sidebarEntries = (entries) =>
    buildToc(entries).flatMap((section) => section.components.flatMap((component) => component.entries));
