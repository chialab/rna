import { fonts } from 'virtual:workbench/config';

/**
 * Loads the configured fonts and sets their families on an element, as CSS variables (`--font-sans` and `--font-mono`,
 * with a prefix): the shell sets the ones of the Tailwind `font-sans` and `font-mono` utilities on the app, the preview
 * its own on the container of the stories.
 */
export function applyFonts(element: HTMLElement, prefix = ''): void {
    if (!fonts) {
        return;
    }
    if (fonts.stylesheet && !document.querySelector(`link[href="${CSS.escape(fonts.stylesheet)}"]`)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = fonts.stylesheet;
        document.head.append(link);
    }
    element.style.setProperty(`--${prefix}font-sans`, fonts.sans);
    element.style.setProperty(`--${prefix}font-mono`, fonts.mono);
}
