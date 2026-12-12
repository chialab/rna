/**
 * @import { GlobalType } from './types.js'
 */

/**
 * @typedef {Object} ViewportPreset
 * @property {string} id
 * @property {string} label
 * @property {number} [width]
 * @property {number} [height]
 */

/**
 * Color vision deficiency simulation: a linear RGB matrix (applied with an SVG filter) or a CSS filter. It helps to spot
 * problems, it is not a substitute for a real accessibility review.
 * @typedef {Object} VisionPreset
 * @property {string} id
 * @property {string} label
 * @property {string} [matrix]
 * @property {string} [css]
 */

/**
 * How the navigation shows the entries with a tag. How the badge looks is up to the viewer that shows it.
 * @typedef {Object} TagOptions
 * @property {string} [label] Text of the badge of the tag: without it, the tag has no badge.
 * @property {boolean} [hidden] The entries with the tag are not listed.
 * @property {string} [type] The kind of the badge, for the viewers that have kinds of badges (VitePress: `info`, `tip`,
 * `warning`, `danger`).
 */

/**
 * What a viewer of the stories shows: plain data, the same for every viewer, which adds its own options.
 * @template {TagOptions} [Tag=TagOptions]
 * @typedef {Object} PreviewConfig
 * @property {string[]} [order] Order of the sections and pages of the navigation, by title (`Section` or
 * `Section/Page`): the ones not listed come last, alphabetically.
 * @property {Record<string, Tag>} [tags] How the navigation shows the entries with a tag.
 * @property {ViewportPreset[]} [viewports] Preset viewports of the stories.
 * @property {VisionPreset[]} [visions] Preset color vision simulations of the stories.
 * @property {GlobalType[]} [globalTypes] Globals: toolbar-like settings applied to every story and passed to them in
 * `context.globals`. `theme`, `locale`, `direction` and `motion` are applied by `applyGlobals`.
 * @property {Record<string, string>} [globalParams] Globals also passed to the stories as URL parameters, by global
 * id: `{ locale: 'lng' }`.
 */

/** @type {Required<PreviewConfig>} */
export const PREVIEW_DEFAULTS = {
    order: [],
    tags: {},
    viewports: [
        { id: 'responsive', label: 'Responsive' },
        { id: 'mobile', label: 'Mobile (375×667)', width: 375, height: 667 },
        { id: 'tablet', label: 'Tablet (768×1024)', width: 768, height: 1024 },
        { id: 'laptop', label: 'Laptop (1280×800)', width: 1280, height: 800 },
        { id: 'desktop', label: 'Desktop (1920×1080)', width: 1920, height: 1080 },
    ],
    visions: [
        { id: 'none', label: 'None' },
        {
            id: 'protanopia',
            label: 'Protanopia',
            matrix: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0',
        },
        {
            id: 'deuteranopia',
            label: 'Deuteranopia',
            matrix: '0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0',
        },
        {
            id: 'tritanopia',
            label: 'Tritanopia',
            matrix: '0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0',
        },
        {
            id: 'achromatopsia',
            label: 'Achromatopsia',
            matrix: '0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0',
        },
        { id: 'blurred', label: 'Blurred vision', css: 'blur(2px)' },
    ],
    globalTypes: [
        {
            id: 'theme',
            label: 'Theme',
            default: 'auto',
            options: [
                { value: 'auto', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
            ],
        },
        {
            id: 'direction',
            label: 'Direction',
            default: 'ltr',
            options: [
                { value: 'ltr', label: 'Left to right' },
                { value: 'rtl', label: 'Right to left' },
            ],
        },
        {
            id: 'motion',
            label: 'Motion',
            default: 'no-preference',
            options: [
                { value: 'no-preference', label: 'Animated' },
                { value: 'reduce', label: 'Reduced' },
            ],
        },
    ],
    globalParams: {},
};

/**
 * The configuration with the defaults of what is not set: the ones of {@link PREVIEW_DEFAULTS}, or the ones of a viewer
 * with its own options.
 * @template {object} T
 * @param {Partial<T>} config
 * @param {T} defaults
 * @returns {T}
 */
export function resolveConfig(config, defaults) {
    const resolved = { ...defaults };
    for (const [key, value] of Object.entries(config)) {
        if (value !== undefined) {
            /** @type {Record<string, unknown>} */ (resolved)[key] = value;
        }
    }
    return resolved;
}

/**
 * Typed helper for the configuration file of a project.
 * @template {PreviewConfig<any>} T
 * @param {T} config
 * @returns {T}
 */
export const defineConfig = (config) => config;
