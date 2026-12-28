import { mergeOverrides } from '@chialab/cem-analyzer/helpers';

/**
 * @import { ClassField, CustomElementDeclaration, Declaration, Package } from 'custom-elements-manifest'
 * @import { ArgTypes } from './types.js'
 */

/**
 * Derive argTypes from a Custom Elements Manifest.
 * Only the public, writable properties are turned into argTypes (the ones that make sense as controls);
 * the other parts of the manifest (events, slots, CSS, methods) are left to the docs blocks.
 */

/**
 * The members of a union type: the text split at the `|` of the top level, not at the ones in quotes, in template
 * literal types or in brackets (`'a|b' | (() => void)` has two members). A member in parentheses is split too.
 * @param {string} text
 * @returns {string[]}
 */
export function splitUnion(text) {
    /** @type {string[]} */
    const parts = [];
    /** @type {string | undefined} */
    let quote;
    let depth = 0;
    let start = 0;
    for (let index = 0; index < text.length; index++) {
        const char = text[index];
        if (quote) {
            if (char === '\\') {
                index++;
            } else if (char === quote) {
                quote = undefined;
            }
        } else if (char === "'" || char === '"' || char === '`') {
            quote = char;
        } else if (char === '(' || char === '[' || char === '{' || char === '<') {
            depth++;
        } else if (char === ')' || char === ']' || char === '}' || (char === '>' && text[index - 1] !== '=')) {
            depth--;
        } else if (char === '|' && depth === 0) {
            parts.push(text.slice(start, index));
            start = index + 1;
        }
    }
    parts.push(text.slice(start));
    return parts.flatMap((input) => {
        const part = input.trim();
        if (part.startsWith('(') && part.endsWith(')') && isWrapped(part)) {
            return splitUnion(part.slice(1, -1));
        }
        return part ? [part] : [];
    });
}

/**
 * Whether the parentheses at the start and at the end of a type are the same pair: `('a' | 'b')`, not `(a) => (b)`.
 * @param {string} part
 * @returns {boolean}
 */
function isWrapped(part) {
    let depth = 0;
    /** @type {string | undefined} */
    let quote;
    for (let index = 0; index < part.length - 1; index++) {
        const char = part[index];
        if (quote) {
            if (char === '\\') {
                index++;
            } else if (char === quote) {
                quote = undefined;
            }
        } else if (char === "'" || char === '"' || char === '`') {
            quote = char;
        } else if (char === '(') {
            depth++;
        } else if (char === ')' && --depth === 0) {
            return false;
        }
    }
    return true;
}

/**
 * The members of a union type but `undefined` and `null`.
 * @param {string} text
 * @returns {string[]}
 */
const stripNullish = (text) => splitUnion(text).filter((part) => part !== 'undefined' && part !== 'null');

/**
 * A string literal type: `'a'`, `"a"`, or a template literal type without placeholders (`\`a\``).
 * @param {string} part
 * @returns {boolean}
 */
export const isStringLiteral = (part) =>
    /^'(?:[^'\\]|\\.)*'$/.test(part) || /^"(?:[^"\\]|\\.)*"$/.test(part) || /^`(?:[^`\\$]|\\.|\$(?!\{))*`$/.test(part);

/**
 * A string type that is not a literal: `string`, or a template literal type with placeholders (`\`${number}px\``).
 * @param {string} part
 * @returns {boolean}
 */
const isStringType = (part) => part === 'string' || (/^`[\s\S]*`$/.test(part) && !isStringLiteral(part));

/**
 * @param {string} part
 * @returns {boolean}
 */
const isNumberLiteral = (part) => /^-?\d+(\.\d+)?$/.test(part);

/**
 * The value of a string literal type, without its quotes and escapes.
 * @param {string} part
 * @returns {string}
 */
export const unquote = (part) => part.slice(1, -1).replace(/\\([\s\S])/g, '$1');

/**
 * @param {Declaration} declaration
 * @returns {declaration is CustomElementDeclaration & { tagName: string }}
 */
export const isCustomElement = (declaration) =>
    'tagName' in declaration && typeof declaration.tagName === 'string' && declaration.tagName !== '';

/**
 * Members of the public API: not private or protected, and not named like internals (`_foo`, `#foo`).
 * @param {{ name: string; privacy?: string }} member
 * @returns {boolean}
 */
export const isPublicMember = (member) =>
    (!member.privacy || member.privacy === 'public') && !member.name.startsWith('_') && !member.name.startsWith('#');

/**
 * `:state` attributes are internal states reflected for CSS, not inputs.
 * @param {string | undefined} name
 * @returns {boolean}
 */
export const isStateAttribute = (name) => name?.startsWith(':') ?? false;

/**
 * @typedef {{ control: false | { type: string }; options?: (string | number)[]; type?: string }} Inferred
 */

/**
 * Infer the control from the TypeScript type text. Unknown types (classes, enums, functions) have no control.
 * @param {string | undefined} typeText
 * @returns {Inferred}
 */
export function inferControl(typeText) {
    const parts = stripNullish(typeText ?? '');
    if (!parts.length) {
        return { control: false };
    }
    if (parts.every((part) => part === 'boolean' || part === 'true' || part === 'false')) {
        return { control: { type: 'boolean' }, type: 'boolean' };
    }
    if (parts.every(isStringLiteral)) {
        return { control: { type: 'select' }, options: parts.map(unquote), type: 'string' };
    }
    if (parts.every(isNumberLiteral)) {
        return { control: { type: 'select' }, options: parts.map(Number), type: 'number' };
    }
    // `'auto' | string`, `` `${number}px` ``: any string, the literals are only suggestions.
    if (parts.every((part) => isStringLiteral(part) || isStringType(part))) {
        return { control: { type: 'text' }, type: 'string' };
    }
    if (parts.every((part) => isNumberLiteral(part) || part === 'number')) {
        return { control: { type: 'number' }, type: 'number' };
    }
    return { control: false };
}

/**
 * The analyzer adds the reflected attribute name to the field.
 * @typedef {ClassField & { attribute?: string }} Field
 */

/**
 * @param {unknown} member
 * @returns {member is Field}
 */
const isField = (member) => /** @type {{ kind?: string }} */ (member).kind === 'field';

/**
 * The argTypes of the public, writable properties of an element.
 * @param {CustomElementDeclaration} declaration
 * @returns {ArgTypes}
 */
export function extractArgTypes(declaration) {
    /** @type {ArgTypes} */
    const argTypes = {};
    for (const member of mergeOverrides(declaration).members ?? []) {
        if (!isField(member) || member.static || !isPublicMember(member)) {
            continue;
        }
        const inferred =
            member.readonly || isStateAttribute(member.attribute)
                ? /** @type {Inferred} */ ({ control: false })
                : inferControl(member.type?.text);
        if (inferred.control === false) {
            // Not controllable (states, read-only, classes, enums, functions...): keep the index small. A story can still
            // define a control for it in its own `argTypes`.
            continue;
        }
        const defaultValue = member.default;

        argTypes[member.name] = {
            description: member.description,
            type: { name: inferred.type ?? 'other' },
            ...(inferred.options ? { options: inferred.options } : {}),
            control: inferred.control,
            table: {
                category: 'properties',
                ...(defaultValue === undefined ? {} : { defaultValue: { summary: defaultValue } }),
            },
        };
    }
    return argTypes;
}

/**
 * `{ 'dna-button': argTypes }` for every custom element of the manifest: the whole manifest of a project, or the one
 * of an element (`virtual:custom-elements/<tag>` of `@chialab/vite-plugin-cem`).
 * @param {Package} manifest
 * @returns {Record<string, ArgTypes>}
 */
export function buildArgTypesIndex(manifest) {
    /** @type {Record<string, ArgTypes>} */
    const index = {};
    for (const declaration of manifest.modules.flatMap((module) => module.declarations ?? [])) {
        if (isCustomElement(declaration)) {
            index[declaration.tagName] = extractArgTypes(declaration);
        }
    }
    return index;
}
