import type { GlobalType } from './types.ts';

export type GlobalValues = Record<string, string>;

export const defaultGlobals = (types: GlobalType[]): GlobalValues =>
    Object.fromEntries(types.map((type) => [type.id, type.default]));

/** Keep the known globals with an allowed value, filling the rest with the defaults. */
export function normalizeGlobals(types: GlobalType[], input: unknown): GlobalValues {
    const source = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
    return Object.fromEntries(
        types.map((type) => {
            const value = source[type.id];
            const allowed = typeof value === 'string' && type.options.some((option) => option.value === value);
            return [type.id, allowed ? (value as string) : type.default];
        })
    );
}

/** Only what differs from the defaults, for URLs. */
export function changedGlobals(types: GlobalType[], values: GlobalValues): GlobalValues {
    return Object.fromEntries(
        types.filter((type) => values[type.id] !== type.default).map((type) => [type.id, values[type.id] as string])
    );
}
