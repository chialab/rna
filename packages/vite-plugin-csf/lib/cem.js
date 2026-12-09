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
 * @param {string} text
 * @returns {string[]}
 */
const stripNullish = (text) =>
    text
        .split('|')
        .map((part) => part.trim())
        .filter((part) => part && part !== 'undefined' && part !== 'null');

/**
 * @param {string} part
 * @returns {boolean}
 */
export const isStringLiteral = (part) => /^(['"`]).*\1$/.test(part);

/**
 * @param {string} part
 * @returns {boolean}
 */
const isNumberLiteral = (part) => /^-?\d+(\.\d+)?$/.test(part);

/**
 * @param {string} part
 * @returns {string}
 */
export const unquote = (part) => part.slice(1, -1);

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
    if (parts.length === 1 && parts[0] === 'number') {
        return { control: { type: 'number' }, type: 'number' };
    }
    if (parts.length === 1 && parts[0] === 'string') {
        return { control: { type: 'text' }, type: 'string' };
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
    for (const member of declaration.members ?? []) {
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
