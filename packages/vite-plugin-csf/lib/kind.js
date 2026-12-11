/**
 * @import { Preview, PreviewMeta, PreviewStory } from './types.js'
 */

/**
 * The property that marks the objects of the factories of CSF 4 (the preview, its metas and their stories). A symbol of
 * the global registry, so the objects are recognized also when the package is loaded twice (an optimized dependency of
 * Vite beside the source, a bundle of the markdown beside the one of the site), and a plain object never is one.
 */
export const FACTORY_KIND = Symbol.for('@chialab/vite-plugin-csf/kind');

/**
 * @param {unknown} value
 * @param {'preview' | 'meta' | 'story'} kind
 * @returns {boolean}
 */
const isKind = (value, kind) =>
    typeof value === 'object' &&
    value !== null &&
    /** @type {Record<symbol, unknown>} */ (value)[FACTORY_KIND] === kind;

/**
 * Whether a value is a preview created by `definePreview`.
 * @param {unknown} value
 * @returns {value is Preview}
 */
export const isPreview = (value) => isKind(value, 'preview');

/**
 * Whether a value is a meta created by `preview.meta()`.
 * @param {unknown} value
 * @returns {value is PreviewMeta<any>}
 */
export const isMeta = (value) => isKind(value, 'meta');

/**
 * Whether a value is a story created by `meta.story()` or by `story.extend()`.
 * @param {unknown} value
 * @returns {value is PreviewStory<any>}
 */
export const isStory = (value) => isKind(value, 'story');
