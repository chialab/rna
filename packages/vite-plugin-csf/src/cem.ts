import type { ClassField, CustomElementDeclaration, Declaration, Package } from 'custom-elements-manifest';
import type { ArgTypes } from './types.ts';

/**
 * Derive argTypes from a Custom Elements Manifest.
 * Only the public, writable properties are turned into argTypes (the ones that make sense as controls);
 * the other parts of the manifest (events, slots, CSS, methods) are left to the docs blocks.
 */

const stripNullish = (text: string) =>
    text
        .split('|')
        .map((part) => part.trim())
        .filter((part) => part && part !== 'undefined' && part !== 'null');

export const isStringLiteral = (part: string): boolean => /^(['"`]).*\1$/.test(part);
const isNumberLiteral = (part: string) => /^-?\d+(\.\d+)?$/.test(part);
export const unquote = (part: string): string => part.slice(1, -1);

export const isCustomElement = (
    declaration: Declaration
): declaration is CustomElementDeclaration & { tagName: string } =>
    'tagName' in declaration && typeof declaration.tagName === 'string' && declaration.tagName !== '';

/** Members of the public API: not private or protected, and not named like internals (`_foo`, `#foo`). */
export const isPublicMember = (member: { name: string; privacy?: string }): boolean =>
    (!member.privacy || member.privacy === 'public') && !member.name.startsWith('_') && !member.name.startsWith('#');

/** `:state` attributes are internal states reflected for CSS, not inputs. */
export const isStateAttribute = (name: string | undefined): boolean => name?.startsWith(':') ?? false;

type Inferred = { control: false | { type: string }; options?: (string | number)[]; type?: string };

/** Infer the control from the TypeScript type text. Unknown types (classes, enums, functions) have no control. */
export function inferControl(typeText: string | undefined): Inferred {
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

/** The analyzer adds the reflected attribute name to the field. */
type Field = ClassField & { attribute?: string };

const isField = (member: unknown): member is Field => (member as { kind?: string }).kind === 'field';

export function extractArgTypes(declaration: CustomElementDeclaration): ArgTypes {
    const argTypes: ArgTypes = {};
    for (const member of declaration.members ?? []) {
        if (!isField(member) || member.static || !isPublicMember(member)) {
            continue;
        }
        const inferred =
            member.readonly || isStateAttribute(member.attribute)
                ? { control: false as const }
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

/** `{ 'dna-button': argTypes }` for every custom element of the manifest. */
export function buildArgTypesIndex(manifest: Package): Record<string, ArgTypes> {
    const index: Record<string, ArgTypes> = {};
    for (const declaration of manifest.modules.flatMap((module) => module.declarations ?? [])) {
        if (isCustomElement(declaration)) {
            index[declaration.tagName] = extractArgTypes(declaration);
        }
    }
    return index;
}
