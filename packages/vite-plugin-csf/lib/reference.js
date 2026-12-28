import { mergeOverrides } from '@chialab/cem-analyzer/helpers';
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
 * @property {string} [attribute] The attribute of a property (or of a state), shown next to its name.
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
 * The items of the entries that have a name.
 * @param {Named[] | undefined} list
 * @returns {ReferenceItem[]}
 */
const named = (list = []) => list.filter((entry) => entry.name).map((entry) => item(entry));

/**
 * The item of a method, with its signature as type.
 * @param {Member} member
 * @returns {ReferenceItem}
 */
const method = (member) =>
    item(member, { type: signature(/** @type {ClassMethod} */ (/** @type {unknown} */ (member))) });

/**
 * Sections of an element, in reading order. Empty ones are left out.
 * @param {CustomElementDeclaration} source
 * @returns {ReferenceSection[]}
 */
export function referenceOf(source) {
    const declaration = mergeOverrides(source);
    const members = /** @type {Member[]} */ (declaration.members ?? []).filter(isPublicMember);
    const fields = members.filter((member) => member.kind === 'field');
    const methods = members.filter((member) => member.kind === 'method');
    const extras = /** @type {CustomElementDeclaration & { icons?: Named[]; locale?: Named[] }} */ (declaration);
    // The attributes of the properties are shown next to them: the section of the attributes keeps only the others.
    const linked = new Set(
        fields.filter((member) => !member.static && member.attribute).map((member) => member.attribute)
    );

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
            id: 'states',
            title: 'States',
            items: fields
                .filter((member) => !member.static && isStateAttribute(member.attribute))
                .map((member) => item(member)),
        },
        {
            id: 'attributes',
            title: 'Attributes',
            items: named(
                (declaration.attributes ?? []).filter(
                    (attribute) =>
                        isPublicMember(attribute) && !isStateAttribute(attribute.name) && !linked.has(attribute.name)
                )
            ),
        },
        {
            id: 'methods',
            title: 'Methods',
            items: methods.filter((member) => !member.static).map(method),
        },
        {
            id: 'events',
            title: 'Events',
            items: named(declaration.events),
        },
        {
            id: 'slots',
            title: 'Slots',
            items: (declaration.slots ?? []).map((slot) => item({ ...slot, name: slot.name || '(default)' })),
        },
        {
            id: 'css-properties',
            title: 'CSS custom properties',
            items: named(declaration.cssProperties),
        },
        {
            id: 'css-parts',
            title: 'CSS parts',
            items: named(declaration.cssParts),
        },
        {
            id: 'css-states',
            title: 'CSS states',
            items: named(declaration.cssStates),
        },
        {
            id: 'icons',
            title: 'Icons',
            items: named(extras.icons),
        },
        {
            id: 'locale',
            title: 'Locale keys',
            items: named(extras.locale),
        },
        {
            id: 'static-properties',
            title: 'Static properties',
            items: fields.filter((member) => member.static).map((member) => item(member)),
        },
        {
            id: 'static-methods',
            title: 'Static methods',
            items: methods.filter((member) => member.static).map(method),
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
