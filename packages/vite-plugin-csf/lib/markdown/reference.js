import { inlineCode } from './utils.js';

/**
 * @import { ElementReference, ReferenceItem, ReferenceSection } from '../reference.js'
 */

/** The sections of the methods: their type is their signature, after their name. */
const METHODS = new Set(['methods', 'static-methods']);

/** The sections whose items name their attribute when it is not their name: the states (`:loading`). */
const WITH_ATTRIBUTE = new Set(['states']);

/**
 * `- **name** \`type\` (attribute: \`x\`, default: \`x\`, deprecated: why) — description`
 * @param {ReferenceSection} section
 * @param {ReferenceItem} item
 * @returns {string}
 */
function bullet(section, item) {
    const deprecated =
        item.deprecated === true ? 'deprecated' : item.deprecated ? `deprecated: ${item.deprecated}` : '';
    const description = item.description ? ` — ${item.description}` : '';
    if (METHODS.has(section.id)) {
        return `- **${item.name}${item.type ? inlineCode(item.type) : ''}**${deprecated ? ` (${deprecated})` : ''}${description}`;
    }
    const attribute =
        WITH_ATTRIBUTE.has(section.id) && item.attribute && item.attribute !== item.name ? item.attribute : undefined;
    const meta = [
        attribute ? `attribute: ${inlineCode(attribute)}` : '',
        item.default !== undefined ? `default: ${inlineCode(item.default)}` : '',
        deprecated,
    ]
        .filter(Boolean)
        .join(', ');
    return `- **${item.name}**${item.type ? ` ${inlineCode(item.type)}` : ''}${meta ? ` (${meta})` : ''}${description}`;
}

/**
 * The API of an element as markdown: its heading, its description and its sections (`buildReferenceIndex`).
 * @param {ElementReference} component
 * @returns {string}
 */
export function referenceMarkdown(component) {
    const tag = component.extend ?? component.tag;
    const isAttr = component.extend ? ` is="${component.tag}"` : '';
    const lines = ['', `### Element: \`<${tag}${isAttr}>\``];
    if (component.description) {
        lines.push('', component.description);
    }
    for (const section of component.sections) {
        lines.push('', `#### ${section.title}`, '', ...section.items.map((item) => bullet(section, item)));
    }
    return `\n${lines.join('\n')}\n`;
}
