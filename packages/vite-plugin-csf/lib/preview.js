/**
 * @import { GlobalValues } from './globals.js'
 * @import { Parameters } from './types.js'
 */

const MOTION_STYLE = `
*, *::before, *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
    scroll-behavior: auto !important;
}`;

const MOTION_ID = 'csf-motion';

/**
 * Apply the globals to the document of the frame of the stories. A page cannot change what `prefers-color-scheme` or
 * `prefers-reduced-motion` match, so the theme sets `color-scheme` (and `data-theme` for the stories that style it) and
 * the reduced motion switches the animations off with a style rule (and sets `data-motion`). The language and the
 * direction are set on `<html>`; a project can also read them from a URL parameter (`globalParams`).
 * @param {GlobalValues} globals
 * @param {{ document?: Document; autoTheme?: () => unknown }} [options] The document (default: the current one), and
 * the theme of `auto`, like the one of the page of the viewer: without it, or when it is neither `light` nor `dark`,
 * the scheme of the system.
 */
export function applyGlobals(globals, { document: doc = document, autoTheme } = {}) {
    const html = doc.documentElement;
    if (globals.theme) {
        const value = globals.theme === 'auto' ? autoTheme?.() : globals.theme;
        const theme =
            value === 'light' || value === 'dark'
                ? value
                : matchMedia('(prefers-color-scheme: dark)').matches
                  ? 'dark'
                  : 'light';
        html.dataset.theme = theme;
        html.style.colorScheme = theme;
    }
    if (globals.locale) {
        html.lang = globals.locale;
    }
    if (globals.direction) {
        html.dir = globals.direction;
    }
    if (globals.motion) {
        html.dataset.motion = globals.motion;
        let style = doc.getElementById(MOTION_ID);
        if (globals.motion === 'reduce') {
            if (!style) {
                style = doc.createElement('style');
                style.id = MOTION_ID;
                style.textContent = MOTION_STYLE;
                doc.head.append(style);
            }
        } else {
            style?.remove();
        }
    }
}

/**
 * How the docs show a story: `parameters.docs.story`, as the Storybook ones.
 * @param {Parameters | undefined} parameters
 * @returns {{ inline?: unknown; autoplay?: unknown; iframeHeight?: unknown; height?: unknown } | undefined}
 */
const docsStory = (parameters) =>
    /** @type {{ docs?: { story?: Record<string, unknown> } } | undefined} */ (parameters)?.docs?.story;

/**
 * The height a story declares for its docs canvas: `parameters.docs.story.iframeHeight` (or `height`). A number is
 * pixels, a string is a CSS length. Without it the canvas follows the height of the story.
 * @param {Parameters | undefined} parameters
 * @returns {string | undefined}
 */
export function docsHeight(parameters) {
    const story = docsStory(parameters);
    const value = story?.iframeHeight ?? story?.height;
    if (typeof value === 'number' && value > 0) {
        return `${value}px`;
    }
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * Whether the docs canvas renders the story in the page (the default, as Storybook does for web components) or in a
 * frame (`parameters.docs.story.inline: false`).
 * @param {Parameters | undefined} parameters
 */
export const docsInline = (parameters) => docsStory(parameters)?.inline !== false;

/**
 * Whether the docs canvas runs the `play` function of the story: only with `parameters.docs.story.autoplay: true`, as
 * Storybook does since version 7.
 * @param {Parameters | undefined} parameters
 */
export const docsAutoplay = (parameters) => docsStory(parameters)?.autoplay === true;
