import { fonts } from 'virtual:workbench/config';

/** Loads the configured fonts and exposes them as the Tailwind `font-sans` / `font-mono` families. */
export function applyFonts(): void {
    if (!fonts) {
        return;
    }
    if (fonts.stylesheet) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = fonts.stylesheet;
        document.head.append(link);
    }
    document.documentElement.style.setProperty('--font-sans', fonts.sans);
    document.documentElement.style.setProperty('--font-mono', fonts.mono);
}
