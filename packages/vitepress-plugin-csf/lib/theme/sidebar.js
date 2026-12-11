import { order, route, tags } from 'virtual:vitepress-plugin-csf/config';
import { buildToc as buildTocOf } from '@chialab/vite-plugin-csf/toc';
import { entryLink, STORY_PAGE } from '../links.js';

/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { DefaultTheme } from 'vitepress'
 */

/** @typedef {import('@chialab/vite-plugin-csf/toc').TocComponent} SidebarComponent */

/** @param {string} text */
const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * The entries of the sidebar, with the order and the tags of the configuration (`buildToc` of `@chialab/vite-plugin-csf/toc`).
 * @param {IndexEntry[]} entries
 */
const buildToc = (entries) => buildTocOf(entries, { order, tags });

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
        return { text: componentText(component), link: first ? entryLink(route, first) : route };
    }
    return {
        text: componentText(component),
        collapsed: false,
        items: component.entries.map((entry) => ({
            text: escapeHtml(entry.type === 'docs' ? 'Docs' : entry.name),
            link: entryLink(route, entry),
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
 * The sidebars of VitePress of the entries, by path: the pages of a component (`<route><title>--`) and the page of the
 * stories, with the given story, have the sidebar with the component open, the other pages the one with every component
 * closed. Every page renders its sidebar, also in the build: the stories of the other components are not in it, or
 * every page would carry all the stories of the site.
 * @param {IndexEntry[]} entries
 * @param {string} [story] The id of the story of the page of the stories.
 * @returns {DefaultTheme.SidebarMulti}
 */
export function buildSidebar(entries, story) {
    const toc = buildToc(entries);
    const closed = sidebarOf(toc);
    const components = toc.flatMap((section) => section.components);
    /** @type {DefaultTheme.SidebarMulti} */
    const sidebar = {};
    for (const component of components) {
        sidebar[`${route}${prefixOf(component)}`] = sidebarOf(toc, component);
    }
    const open = story
        ? components.find((component) => component.entries.some((entry) => entry.id === story))
        : undefined;
    sidebar[`${route}${STORY_PAGE}`] = open ? sidebarOf(toc, open) : closed;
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
        link: section.components[0]?.entries[0] ? entryLink(route, section.components[0].entries[0]) : route,
    }));
    sidebar[route] = sections;
    sidebar['/'] = sections;
    return sidebar;
}
