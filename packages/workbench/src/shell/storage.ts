/** The preferences of the shell (panel sizes, closed sections, globals) live in `localStorage`. */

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
        // storage unavailable: sizes are just not persisted.
    }
}
