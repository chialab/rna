import { isCustomElement, isPublicMember, isStateAttribute } from './cem.js';

/**
 * @import { ClassMethod, CustomElementDeclaration, Package } from 'custom-elements-manifest'
 */

/**
 * The API of every custom element, for the `ArgTypes` block of the docs: everything the Custom Elements Manifest knows,
 * not only the properties that can have a control (those are in `cem.js`).
 */

/**
 * @typedef {Object} ReferenceItem
 * @property {string} name
 * @property {string} [description]
 * @property {string} [type] Type of a property, attribute or event; signature of a method.
 * @property {string} [default]
 * @property {string | boolean} [deprecated]
 * @property {string} [attribute] The attribute that reflects a property.
 */

/**
 * @typedef {Object} ReferenceSection
 * @property {string} id
 * @property {string} title
 * @property {ReferenceItem[]} items
 */

/**
 * @typedef {Object} ElementReference
 * @property {string} tag
 * @property {string} [extend] The native element a customized built-in extends (`<button is="dna-button">`).
 * @property {string} [description]
 * @property {ReferenceSection[]} sections
 */

/**
 * @typedef {Object} Named
 * @property {string} [name]
 * @property {string} [description]
 * @property {string | boolean} [deprecated]
 * @property {{ text?: string }} [type]
 * @property {string} [default]
 * @property {string} [attribute]
 */

/**
 * @typedef {Named & { kind: string; name: string; static?: boolean; privacy?: string }} Member
 */

/**
 * @param {Named} source
 * @param {Partial<ReferenceItem>} [extra]
 * @returns {ReferenceItem}
 */

const item = (source, extra = {}) => ({
    name: source.name ?? '',
    ...(source.description ? { description: source.description } : {}),
    ...(source.type?.text ? { type: source.type.text } : {}),
    ...(source.default !== undefined ? { default: source.default } : {}),
    ...(source.deprecated ? { deprecated: source.deprecated } : {}),
    ...(source.attribute ? { attribute: source.attribute } : {}),
    ...extra,
});

/**
 * `(a: string, b?: number): void`
 * @param {ClassMethod} method
 * @returns {string}
 */
export function signature(method) {
    const params = (method.parameters ?? [])
        .map((param) => `${param.name}${param.optional ? '?' : ''}: ${param.type?.text ?? 'any'}`)
        .join(', ');
    return `(${params}): ${method.return?.type?.text ?? 'void'}`;
}

/**
 * Sections of an element, in reading order. Empty ones are left out.
 * @param {CustomElementDeclaration} declaration
 * @returns {ReferenceSection[]}
 */
export function referenceOf(declaration) {
    const members = /** @type {Member[]} */ (declaration.members ?? []).filter(isPublicMember);
    const fields = members.filter((member) => member.kind === 'field');
    const methods = members.filter((member) => member.kind === 'method');
    const extras = /** @type {CustomElementDeclaration & { icons?: Named[]; locale?: Named[] }} */ (declaration);

    /** @type {ReferenceSection[]} */
    const sections = [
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
                .map((member) =>
                    item(member, { type: signature(/** @type {ClassMethod} */ (/** @type {unknown} */ (member))) })
                ),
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
                .map((member) =>
                    item(member, { type: signature(/** @type {ClassMethod} */ (/** @type {unknown} */ (member))) })
                ),
        },
    ];
    return sections.filter((section) => section.items.length > 0);
}

/**
 * `{ 'dna-button': reference }` for every custom element of the manifest: the whole manifest of a project, or the one
 * of an element (`virtual:custom-elements/<tag>` of `@chialab/vite-plugin-cem`).
 * @param {Package} manifest
 * @returns {Record<string, ElementReference>}
 */
export function buildReferenceIndex(manifest) {
    /** @type {Record<string, ElementReference>} */
    const index = {};
    const definitions = manifest.modules.flatMap((module) => module.exports ?? []);
    for (const declaration of manifest.modules.flatMap((module) => module.declarations ?? [])) {
        if (!isCustomElement(declaration)) {
            continue;
        }
        const definition = /** @type {{ extend?: string } | undefined} */ (
            definitions.find(
                (entry) => entry.kind === 'custom-element-definition' && entry.declaration?.name === declaration.name
            )
        );
        index[declaration.tagName] = {
            tag: declaration.tagName,
            ...(definition?.extend ? { extend: definition.extend } : {}),
            ...(declaration.description ? { description: declaration.description } : {}),
            sections: referenceOf(declaration),
        };
    }
    return index;
}
