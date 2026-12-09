import { GLOBALS_KEY, resolveScheme } from '../core/scheme.ts';
import { readStored } from './storage.ts';

const query = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');

/**
 * Set the scheme of the shell on its element: `data-theme` for the variables of its styles (`scheme.css`),
 * `color-scheme` for the native controls.
 */
export function applyScheme(value: string, element: HTMLElement): void {
    const scheme = resolveScheme(value, query().matches);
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
    query().addEventListener('change', update);
    window.addEventListener('storage', onStorage);
    return () => {
        query().removeEventListener('change', update);
        window.removeEventListener('storage', onStorage);
    };
}
