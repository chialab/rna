/**
 * @import { GlobalType } from './types.js'
 */

/**
 * @typedef {Record<string, string>} GlobalValues
 */

/**
 * The default value of every global.
 * @param {GlobalType[]} types
 * @returns {GlobalValues}
 */
export const defaultGlobals = (types) => Object.fromEntries(types.map((type) => [type.id, type.default]));

/**
 * Keep the known globals with an allowed value, filling the rest with the defaults.
 * @param {GlobalType[]} types
 * @param {unknown} input
 * @returns {GlobalValues}
 */
export function normalizeGlobals(types, input) {
    const source = /** @type {Record<string, unknown>} */ (typeof input === 'object' && input !== null ? input : {});
    return Object.fromEntries(
        types.map((type) => {
            const value = source[type.id];
            const allowed = typeof value === 'string' && type.options.some((option) => option.value === value);
            return [type.id, allowed ? /** @type {string} */ (value) : type.default];
        })
    );
}

/**
 * Only what differs from the defaults, for URLs.
 * @param {GlobalType[]} types
 * @param {GlobalValues} values
 * @returns {GlobalValues}
 */
export function changedGlobals(types, values) {
    return Object.fromEntries(
        types.filter((type) => values[type.id] !== type.default).map((type) => [type.id, values[type.id]])
    );
}
