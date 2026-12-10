/**
 * The preferences of the workbench (panel sizes, closed sections, globals, the tab of the code groups) live in
 * `localStorage`, as JSON.
 */

export function readStored<T>(key: string, fallback: T): T {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : (JSON.parse(value) as T);
    } catch {
        return fallback;
    }
}

export function writeStored(key: string, value: unknown): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Storage unavailable: the preferences are just not persisted.
    }
}
