/** Color scheme of the workbench: `auto` follows the system, the others are explicit. */
export type Scheme = 'auto' | 'light' | 'dark';

/** Where the shell keeps its globals; the theme is the one the docs and the previews follow. */
export const GLOBALS_KEY = 'wb:globals';

export function resolveScheme(value: unknown, prefersDark: boolean): 'light' | 'dark' {
    if (value === 'light' || value === 'dark') {
        return value;
    }
    return prefersDark ? 'dark' : 'light';
}
