import type { GlobalValues } from '@chialab/vite-plugin-csf';
import { resolveScheme } from '../core/scheme.ts';
import { currentTheme } from '../shell/scheme.ts';

const MOTION_STYLE = `
*, *::before, *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
    scroll-behavior: auto !important;
}`;

/**
 * Apply the globals to the preview document. A page cannot change what `prefers-color-scheme` or
 * `prefers-reduced-motion` match, so the theme sets `color-scheme` (and `data-theme` for stories that style it) and
 * the reduced motion global switches animations off with a style rule (and sets `data-motion`). The language is set on
 * `<html>`; a project can also read it from a URL parameter (`globalParams` of the configuration).
 */
export function applyGlobals(globals: GlobalValues, doc: Document = document): void {
    const html = doc.documentElement;
    if (globals.theme) {
        // `auto` is the theme of the shell, which follows the system unless the user chose one.
        const theme = resolveScheme(
            globals.theme === 'auto' ? currentTheme() : globals.theme,
            matchMedia('(prefers-color-scheme: dark)').matches
        );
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
        let style = doc.getElementById('workbench-motion');
        if (globals.motion === 'reduce') {
            if (!style) {
                style = doc.createElement('style');
                style.id = 'workbench-motion';
                style.textContent = MOTION_STYLE;
                doc.head.append(style);
            }
        } else {
            style?.remove();
        }
    }
}
