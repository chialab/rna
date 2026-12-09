import './custom-elements.js';
import { isValidElement } from 'react';

/**
 * @import { ReactElement, ReactNode } from 'react'
 */

/**
 * The props the markdown reads of an element.
 * @typedef {{ children?: ReactNode; className?: string; href?: string; src?: string; alt?: string; [key: string]: unknown }} Props
 */

/**
 * @param {unknown} value
 * @returns {value is ReactElement<Props>}
 */
const isElement = (value) => isValidElement(value);

/**
 * Map React prop names to their HTML attribute equivalents.
 */
/** @type {Record<string, string>} */
const ATTRIBUTE_NAMES = {
    className: 'class',
    htmlFor: 'for',
    colSpan: 'colspan',
    rowSpan: 'rowspan',
};

/**
 * Void HTML elements that must be serialised as self-closing tags.
 */
const VOID_ELEMENTS = new Set(['br', 'col', 'hr', 'img', 'input']);

/**
 * Structural HTML elements whose children are laid out on their own indented
 * lines for readability.
 */
const BLOCK_ELEMENTS = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup', 'details']);

/**
 * The indentation string used for nested block elements in the HTML output.
 */
const INDENT = '    ';

/**
 * Serialise the props of a React element to an HTML attribute string.
 * @param {Record<string, unknown>} props The element props (without `children`).
 * @returns {string} The serialised attributes, each prefixed with a space.
 */
function formatAttributes(props) {
    return Object.entries(props)
        .filter(([, value]) => value != null && value !== false)
        .map(([key, value]) =>
            value === true ? ` ${ATTRIBUTE_NAMES[key] ?? key}` : ` ${ATTRIBUTE_NAMES[key] ?? key}="${String(value)}"`
        )
        .join('');
}

/**
 * Serialise a React virtual node back to raw HTML, preserving its tags. Used for
 * elements (tables, details) that have no faithful Markdown equivalent. Block
 * elements are indented onto their own lines; inline content stays on one line.
 * @param {ReactNode} vnode The React virtual node to serialise.
 * @param {number} [depth] The current indentation depth.
 * @returns {string} The HTML string representation of the virtual node.
 */
function renderToHtml(vnode, depth = 0) {
    if (typeof vnode === 'string') {
        return vnode;
    }
    if (Array.isArray(vnode)) {
        return vnode.map((child) => renderToHtml(child, depth)).join('');
    }
    if (isElement(vnode)) {
        if (typeof vnode.type === 'function') {
            return renderToHtml(Reflect.apply(vnode.type, null, [vnode.props]), depth);
        }
        if (typeof vnode.type !== 'string') {
            return renderToHtml(vnode.props.children, depth);
        }
        const { children, ...props } = vnode.props;
        const tag = vnode.type;
        const attributes = formatAttributes(props);
        if (VOID_ELEMENTS.has(tag)) {
            return `<${tag}${attributes} />`;
        }
        if (BLOCK_ELEMENTS.has(tag)) {
            const items = (Array.isArray(children) ? children : [children])
                .filter((child) => !(typeof child === 'string' && !child.trim()))
                .map((child) =>
                    isElement(child) && typeof child.type === 'string' && BLOCK_ELEMENTS.has(child.type)
                        ? renderToHtml(child, depth + 1)
                        : `${INDENT.repeat(depth + 1)}${renderToHtml(child, depth + 1)}`
                );
            const pad = INDENT.repeat(depth);
            if (!items.length) {
                return `${pad}<${tag}${attributes}></${tag}>`;
            }
            return `${pad}<${tag}${attributes}>\n${items.join('\n')}\n${pad}</${tag}>`;
        }
        return `<${tag}${attributes}>${renderToHtml(children, depth)}</${tag}>`;
    }
    return '';
}

/**
 * Convert a React virtual node to a Markdown string.
 * @param {ReactNode} vnode The React virtual node to convert.
 * @returns {string} The Markdown string representation of the virtual node.
 */
export function renderToString(vnode) {
    if (typeof vnode === 'string') {
        return vnode;
    }
    if (Array.isArray(vnode)) {
        return vnode.map((child) => renderToString(child)).join('');
    }
    if (isElement(vnode)) {
        if (typeof vnode.type === 'function') {
            return renderToString(Reflect.apply(vnode.type, null, [vnode.props]));
        }
        switch (vnode.type) {
            case 'h1':
                return `\n# ${renderToString(vnode.props.children)}\n`;
            // Use a bold paragraph instead of a heading for a better Markdown preview in GitHub and VS Code.
            // Then, downlevel the rest of the headings to avoid skipping heading levels.
            case 'h2':
                return `\n**${renderToString(vnode.props.children)}**\n`;
            case 'h3':
                return `\n## ${renderToString(vnode.props.children)}\n`;
            case 'h4':
                return `\n### ${renderToString(vnode.props.children)}\n`;
            case 'h5':
                return `\n#### ${renderToString(vnode.props.children)}\n`;
            case 'h6':
                return `\n##### ${renderToString(vnode.props.children)}\n`;
            case 'p':
                return `\n${renderToString(vnode.props.children)}\n`;
            case 'strong':
                return `**${renderToString(vnode.props.children)}**`;
            case 'em':
                return `*${renderToString(vnode.props.children)}*`;
            case 'a':
                return `[${renderToString(vnode.props.children)}](${vnode.props.href})`;
            case 'img':
                return `![${vnode.props.alt ?? ''}](${vnode.props.src})`;
            case 'br':
                return '\n';
            case 'hr':
                return '\n---\n';
            case 'blockquote':
                return `\n> ${renderToString(vnode.props.children).trim().replace(/\n/g, '\n> ')}\n`;
            case 'pre': {
                let language = '';
                const children = [vnode.props.children].flatMap((c) => {
                    if (isElement(c) && c.type === 'code') {
                        if (c.props.className?.startsWith('language-')) {
                            language = c.props.className.slice('language-'.length);
                        }
                        return c.props.children;
                    }
                    return c;
                });
                return `\n\`\`\`${language}\n${renderToString(children).trim()}\n\`\`\`\n`;
            }
            case 'code':
                return `\`${renderToString(vnode.props.children)}\``;
            case 'ul':
                return `\n${renderToString(vnode.props.children)}\n`;
            case 'ol': {
                const children = Array.isArray(vnode.props.children) ? vnode.props.children : [vnode.props.children];
                const items = [];
                for (const child of children) {
                    if (isElement(child) && child.type === 'li') {
                        items.push(`${items.length + 1}. ${renderToString(child.props.children)}`);
                    }
                }
                return `\n${items.join('\n')}\n`;
            }
            case 'li':
                return `- ${renderToString(vnode.props.children)}`;
            // Elements without a faithful Markdown equivalent: keep the raw HTML.
            case 'table':
            case 'details':
                return `\n${renderToHtml(vnode)}\n`;
            default:
                return renderToString(vnode.props.children);
        }
    }
    return '';
}
