import { GLOBALS_KEY, resolveScheme } from '../core/scheme.ts';
import { readStored } from './storage.ts';

const query = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');

/** Set the scheme of a document: `data-theme` for the styles, `color-scheme` for the native controls. */
export function applyScheme(value: string, doc: Document = document): void {
    const scheme = resolveScheme(value, query().matches);
    doc.documentElement.dataset.theme = scheme;
    doc.documentElement.style.colorScheme = scheme;
}

/** The theme chosen in the shell (`auto`, `light` or `dark`). */
export const currentTheme = (): string => readStored<{ theme?: string }>(GLOBALS_KEY, {}).theme ?? 'auto';

/**
 * Follow the theme of the shell: apply it now, and again when it changes (the shell and its frames are on the same
 * origin, so a `storage` event reaches the frames) or when the system scheme changes while it is `auto`.
 * `onChange` is called with the resolved scheme.
 */
export function followScheme(onChange?: (scheme: 'light' | 'dark') => void): void {
    const update = () => {
        applyScheme(currentTheme());
        onChange?.(resolveScheme(currentTheme(), query().matches));
    };
    update();
    query().addEventListener('change', update);
    window.addEventListener('storage', (event) => {
        if (event.key === GLOBALS_KEY) {
            update();
        }
    });
}
