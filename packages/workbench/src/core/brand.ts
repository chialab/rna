import { fonts } from 'virtual:workbench/config';

/**
 * Loads the configured fonts and sets their families on an element, as the CSS variables `--wb-font-sans` and
 * `--wb-font-mono`: the ones of the `wb:font-sans` and `wb:font-mono` utilities of the shell and of the docs page, and of
 * the container of the stories in the preview.
 */
export function applyFonts(element: HTMLElement): void {
    if (!fonts) {
        return;
    }
    if (fonts.stylesheet && !document.querySelector(`link[href="${CSS.escape(fonts.stylesheet)}"]`)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = fonts.stylesheet;
        document.head.append(link);
    }
    element.style.setProperty('--wb-font-sans', fonts.sans);
    element.style.setProperty('--wb-font-mono', fonts.mono);
}
