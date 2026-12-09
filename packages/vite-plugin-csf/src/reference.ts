import type { ClassMethod, CustomElementDeclaration, Package } from 'custom-elements-manifest';
import { isCustomElement, isPublicMember, isStateAttribute } from './cem.ts';

/**
 * The API of every custom element, for the `ArgTypes` block of the docs: everything the Custom Elements Manifest knows,
 * not only the properties that can have a control (those are in `core/cem.ts`).
 */

export interface ReferenceItem {
    name: string;
    description?: string;
    /** Type of a property, attribute or event; signature of a method. */
    type?: string;
    default?: string;
    deprecated?: string | boolean;
    /** The attribute that reflects a property. */
    attribute?: string;
}

export interface ReferenceSection {
    id: string;
    title: string;
    items: ReferenceItem[];
}

export interface ElementReference {
    tag: string;
    /** The native element a customized built-in extends (`<button is="dna-button">`). */
    extend?: string;
    description?: string;
    sections: ReferenceSection[];
}

interface Named {
    name?: string;
    description?: string;
    deprecated?: string | boolean;
    type?: { text?: string };
    default?: string;
}

type Member = {
    kind: string;
    name: string;
    static?: boolean;
    privacy?: string;
    description?: string;
    deprecated?: string | boolean;
    type?: { text?: string };
    default?: string;
    attribute?: string;
};

const item = (source: Named & { attribute?: string }, extra: Partial<ReferenceItem> = {}): ReferenceItem => ({
    name: source.name ?? '',
    ...(source.description ? { description: source.description } : {}),
    ...(source.type?.text ? { type: source.type.text } : {}),
    ...(source.default !== undefined ? { default: source.default } : {}),
    ...(source.deprecated ? { deprecated: source.deprecated } : {}),
    ...(source.attribute ? { attribute: source.attribute } : {}),
    ...extra,
});

/** `(a: string, b?: number): void` */
export function signature(method: ClassMethod): string {
    const params = (method.parameters ?? [])
        .map((param) => `${param.name}${param.optional ? '?' : ''}: ${param.type?.text ?? 'any'}`)
        .join(', ');
    return `(${params}): ${method.return?.type?.text ?? 'void'}`;
}

/** Sections of an element, in reading order. Empty ones are left out. */
export function referenceOf(declaration: CustomElementDeclaration): ReferenceSection[] {
    const members = ((declaration.members ?? []) as Member[]).filter(isPublicMember);
    const fields = members.filter((member) => member.kind === 'field');
    const methods = members.filter((member) => member.kind === 'method');
    const extras = declaration as CustomElementDeclaration & { icons?: Named[]; locale?: Named[] };

    const sections: ReferenceSection[] = [
        {
            id: 'properties',
            title: 'Properties',
            items: fields
                .filter((member) => !member.static && !isStateAttribute(member.attribute))
                .map((member) => item(member)),
        },
        {
            id: 'attributes',
            title: 'Attributes',
            items: (declaration.attributes ?? [])
                .filter((attribute) => attribute.name && !isStateAttribute(attribute.name))
                .map((attribute) => item(attribute)),
        },
        {
            id: 'methods',
            title: 'Methods',
            items: methods
                .filter((member) => !member.static)
                .map((member) => item(member, { type: signature(member as unknown as ClassMethod) })),
        },
        {
            id: 'events',
            title: 'Events',
            items: (declaration.events ?? []).filter((event) => event.name).map((event) => item(event)),
        },
        {
            id: 'slots',
            title: 'Slots',
            items: (declaration.slots ?? []).map((slot) => item({ ...slot, name: slot.name || '(default)' })),
        },
        {
            id: 'css-properties',
            title: 'CSS custom properties',
            items: (declaration.cssProperties ?? []).filter((prop) => prop.name).map((prop) => item(prop)),
        },
        {
            id: 'css-parts',
            title: 'CSS parts',
            items: (declaration.cssParts ?? []).filter((part) => part.name).map((part) => item(part)),
        },
        {
            id: 'css-states',
            title: 'CSS states',
            items: (declaration.cssStates ?? []).filter((state) => state.name).map((state) => item(state)),
        },
        {
            id: 'icons',
            title: 'Icons',
            items: (extras.icons ?? []).filter((icon) => icon.name).map((icon) => item(icon)),
        },
        {
            id: 'locale',
            title: 'Locale keys',
            items: (extras.locale ?? []).filter((key) => key.name).map((key) => item(key)),
        },
        {
            id: 'static-properties',
            title: 'Static properties',
            items: fields.filter((member) => member.static).map((member) => item(member)),
        },
        {
            id: 'static-methods',
            title: 'Static methods',
            items: methods
                .filter((member) => member.static)
                .map((member) => item(member, { type: signature(member as unknown as ClassMethod) })),
        },
    ];
    return sections.filter((section) => section.items.length > 0);
}

/** `{ 'dna-button': reference }` for every custom element of the manifest. */
export function buildReferenceIndex(manifest: Package): Record<string, ElementReference> {
    const index: Record<string, ElementReference> = {};
    const definitions = manifest.modules.flatMap((module) => module.exports ?? []);
    for (const declaration of manifest.modules.flatMap((module) => module.declarations ?? [])) {
        if (!isCustomElement(declaration)) {
            continue;
        }
        const definition = definitions.find(
            (entry) => entry.kind === 'custom-element-definition' && entry.declaration?.name === declaration.name
        ) as { extend?: string } | undefined;
        index[declaration.tagName] = {
            tag: declaration.tagName,
            ...(definition?.extend ? { extend: definition.extend } : {}),
            ...(declaration.description ? { description: declaration.description } : {}),
            sections: referenceOf(declaration),
        };
    }
    return index;
}
