/**
 * @import { HoleRef, PrintHole } from 'storybook/internal/docs-tools'
 */
import { UnprintableArgError, unknownHoleKind } from 'storybook/internal/docs-tools/snippets';

/**
 * The places of the DNA snippets where an arg prints:
 * - `attr`: an attribute of the element created by the default render, printed whole, or not at all;
 * - `value`: the quoted value of an attribute written in a template, after its `=`;
 * - `text`: text written in a template.
 * @typedef {{ kind: 'attr', name: string, defaultValue?: string } | { kind: 'value' } | { kind: 'text' }} DnaHolePlace
 */

/**
 * @param {string} input
 */
export function escapeHtml(input) {
    return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Whether a value equals the default value written in the declaration of the element.
 * @param {unknown} value
 * @param {string | undefined} defaultValue
 */
export function isDefaultValue(value, defaultValue) {
    if (defaultValue === undefined) {
        return false;
    }
    const text = defaultValue.trim();
    if (typeof value === 'string') {
        return text === JSON.stringify(value) || text === `'${value}'` || text === `\`${value}\``;
    }
    return text === String(value);
}

/**
 * Prints an attribute of the element created by the default render, as the DNA source decorator does: nothing for
 * `null`, `undefined`, `false` and default values, the bare name for `true` and empty strings, placeholders for
 * functions, arrays and objects.
 * @param {string} name
 * @param {unknown} value
 * @param {string} [defaultValue]
 * @returns {string}
 */
export function printAttribute(name, value, defaultValue) {
    if (value == null || value === false || isDefaultValue(value, defaultValue)) {
        return '';
    }
    if (typeof value === 'function') {
        return `${name}="..."`;
    }
    if (value === true || value === '') {
        return name;
    }
    let text = value;
    if (value instanceof Date) {
        text = value.toISOString();
    } else if (Array.isArray(value)) {
        text = '[...]';
    } else if (typeof value === 'object') {
        text = '{...}';
    }
    return `${name}="${escapeHtml(String(text))}"`;
}

/**
 * Prints a value written in a template, which must be a primitive.
 * @param {string} arg
 * @param {unknown} value
 * @returns {string}
 */
function printPrimitive(arg, value) {
    if ((value !== null && typeof value === 'object') || typeof value === 'function' || typeof value === 'symbol') {
        throw new UnprintableArgError(arg);
    }
    return value == null ? '' : escapeHtml(String(value));
}

/**
 * Prints the value of an arg changed by a control, for the place of a hole of a DNA snippet.
 * @type {PrintHole<DnaHolePlace>}
 */
export const printHole = (hole, value) => {
    const place = /** @type {HoleRef<DnaHolePlace>} */ (hole);
    const arg = place.arg ?? '';
    switch (place.kind) {
        case 'attr':
            return printAttribute(place.name, value, place.defaultValue);
        case 'value':
            return `"${printPrimitive(arg, value)}"`;
        case 'text':
            return printPrimitive(arg, value);
        default:
            return unknownHoleKind(place);
    }
};
