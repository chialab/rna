import { readStored } from './storage.ts';

/** Where the shell keeps its globals; the theme is the one the docs and the previews follow. */
export const GLOBALS_KEY = 'wb:globals';

export function resolveScheme(value: unknown, prefersDark: boolean): 'light' | 'dark' {
    if (value === 'light' || value === 'dark') {
        return value;
    }
    return prefersDark ? 'dark' : 'light';
}

/** The media query of the dark scheme of the system. */
export const darkQuery = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');

/**
 * Set a scheme on an element: `data-theme` for the variables of its styles (`scheme.css`), `color-scheme` for the
 * native controls.
 */
export function applyScheme(value: string, element: HTMLElement): void {
    const scheme = resolveScheme(value, darkQuery().matches);
    element.dataset.theme = scheme;
    element.style.colorScheme = scheme;
}

/** The theme chosen in the shell (`auto`, `light` or `dark`). */
export const currentTheme = (): string => readStored<{ theme?: string }>(GLOBALS_KEY, {}).theme ?? 'auto';

/**
 * Follow the theme of the shell on an element: apply it now, and again when it changes (in another tab of the
 * workbench, with a `storage` event) or when the system scheme changes while it is `auto`. Returns a function that
 * stops following it.
 */
export function followScheme(element: HTMLElement): () => void {
    const update = () => applyScheme(currentTheme(), element);
    const onStorage = (event: StorageEvent) => {
        if (event.key === GLOBALS_KEY) {
            update();
        }
    };
    update();
    darkQuery().addEventListener('change', update);
    window.addEventListener('storage', onStorage);
    return () => {
        darkQuery().removeEventListener('change', update);
        window.removeEventListener('storage', onStorage);
    };
}
