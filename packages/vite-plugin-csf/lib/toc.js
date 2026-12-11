/**
 * @import { IndexEntry } from './types.js'
 * @import { TagOptions } from './config.js'
 */

/**
 * A component of the navigation: the entries with the same title.
 * @typedef {Object} TocComponent
 * @property {string} title The whole title, `Interaction/Button`.
 * @property {string} label The title without its section, `Button`.
 * @property {string[]} tags The tags of its entries.
 * @property {IndexEntry[]} entries The docs page, then the stories.
 * @property {number} score The best score of its entries, while searching.
 */

/**
 * A section of the navigation: the first segment of the titles.
 * @typedef {Object} TocSection
 * @property {string} label
 * @property {TocComponent[]} components
 * @property {number} score The best score of its components, while searching.
 */

/**
 * @typedef {Object} TocConfig
 * @property {readonly string[]} [order] Order of the sections and of the pages, by title (`order` of the config).
 * @property {Record<string, TagOptions>} [tags] The entries with a hidden tag are left out (`tags` of the config).
 */

/**
 * The place of a title in the configured order: the titles that are not listed come after the others.
 * @param {readonly string[]} order
 * @param {string} title
 */
const rank = (order, title) => {
    const index = order.indexOf(title);
    return index === -1 ? Number.POSITIVE_INFINITY : index;
};

/**
 * Compare two titles (a section, `Interaction`, or a page, `Interaction/Button`) in the order of the navigation: the
 * configured order, then alphabetically.
 * @param {readonly string[]} order
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareTitles(order, a, b) {
    const diff = rank(order, a) - rank(order, b);
    return Number.isNaN(diff) || diff === 0 ? a.localeCompare(b) : diff;
}

/**
 * The navigation of the entries: sections (the first segment of the titles), components (the rest of the title) and
 * their entries, the docs page first, in the configured order. The entries with a hidden tag are left out. With
 * `score`, only the entries it scores are listed, the best ones first (a search).
 * @param {IndexEntry[]} entries
 * @param {TocConfig} [config]
 * @param {(entry: IndexEntry) => number | undefined} [score] The score of an entry, `undefined` to leave it out.
 * @returns {TocSection[]}
 */
export function buildToc(entries, { order = [], tags = {} } = {}, score = undefined) {
    /** @type {Map<string, TocComponent>} */
    const components = new Map();
    for (const entry of entries) {
        if (entry.tags.some((tag) => tags[tag]?.hidden)) {
            continue;
        }
        const value = score ? score(entry) : 0;
        if (value === undefined) {
            continue;
        }
        let component = components.get(entry.title);
        if (!component) {
            const segments = entry.title.split('/').map((segment) => segment.trim());
            component = {
                title: entry.title,
                label: segments.slice(1).join(' / ') || segments[0] || entry.title,
                tags: [],
                entries: [],
                score: 0,
            };
            components.set(entry.title, component);
        }
        component.score = Math.max(component.score, value);
        if (entry.type === 'docs') {
            component.entries.unshift(entry);
        } else {
            component.entries.push(entry);
        }
        component.tags = [...new Set([...component.tags, ...entry.tags])];
    }
    /** @type {Map<string, TocSection>} */
    const sections = new Map();
    for (const component of components.values()) {
        const label = component.title.split('/')[0]?.trim() ?? component.title;
        let section = sections.get(label);
        if (!section) {
            section = { label, components: [], score: 0 };
            sections.set(label, section);
        }
        section.components.push(component);
        section.score = Math.max(section.score, component.score);
    }
    /** @type {(a: { score: number }, b: { score: number }, titles: [string, string]) => number} */
    const compare = (a, b, [first, second]) => (score ? b.score - a.score : compareTitles(order, first, second));
    const result = [...sections.values()].sort((a, b) => compare(a, b, [a.label, b.label]));
    for (const section of result) {
        section.components.sort((a, b) => compare(a, b, [a.title, b.title]));
    }
    return result;
}
