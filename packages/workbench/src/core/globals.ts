/** A global: a toolbar-like setting applied to every story and passed to it in `context.globals`. */
export interface GlobalType {
    id: string;
    label: string;
    options: { value: string; label: string }[];
    /** Value of the first load, and of the stories rendered by tests and visual regression. */
    default: string;
}

/** The values of the globals, by id. */
export type GlobalValues = Record<string, string>;

/** Keep the known globals with an allowed value, filling the rest with the defaults. */
export function normalizeGlobals(types: GlobalType[], input: unknown): GlobalValues {
    const source = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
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
