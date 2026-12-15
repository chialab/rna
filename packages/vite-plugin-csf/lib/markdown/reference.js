import { inlineCode } from './utils.js';

/**
 * @import { ElementReference, ReferenceItem, ReferenceSection } from '../reference.js'
 */

/** The sections of the methods: their type is their signature, after their name. */
const METHODS = new Set(['methods', 'static-methods']);

/**
 * `- **name** \`[attribute]\` \`type\` (default: \`x\`, deprecated: why) — description`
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
    const meta = [item.default !== undefined ? `default: ${inlineCode(item.default)}` : '', deprecated]
        .filter(Boolean)
        .join(', ');
    const attribute = item.attribute && item.attribute !== item.name ? ` ${inlineCode(`[${item.attribute}]`)}` : '';
    return `- **${item.name}**${attribute}${item.type ? ` ${inlineCode(item.type)}` : ''}${meta ? ` (${meta})` : ''}${description}`;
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
