import { gfmStrikethroughToMarkdown } from 'mdast-util-gfm-strikethrough';
import { defaultHandlers, toMarkdown } from 'mdast-util-to-markdown';
import { isValidElement } from 'react';

/**
 * @import { Html, ListItem, Nodes, PhrasingContent, Root, RootContent } from 'mdast'
 * @import { Handle } from 'mdast-util-to-markdown'
 * @import { ReactElement, ReactNode } from 'react'
 */

/**
 * The text without its leading and trailing blank lines, the spaces of the other lines kept. Without a regular
 * expression, which would be slow on long runs of new lines.
 * @param {string} value
 * @returns {string}
 */
function trimBlankLines(value) {
    const lines = value.split('\n');
    let start = 0;
    let end = lines.length;
    while (start < end && !lines[start].trim()) {
        start++;
    }
    while (end > start && !lines[end - 1].trim()) {
        end--;
    }
    const text = lines.slice(start, end).join('\n');
    return end < lines.length && text.endsWith('\r') ? text.slice(0, -1) : text;
}

/**
 * The props the markdown reads of an element.
 * @typedef {{ children?: ReactNode; className?: string; href?: string; src?: string; alt?: string; title?: string; start?: number; [key: string]: unknown }} Props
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
 * The mdast nodes that are blocks: the others are phrasing content, grouped in paragraphs where blocks are expected.
 */
const FLOW_NODES = new Set(['blockquote', 'code', 'heading', 'html', 'list', 'paragraph', 'table', 'thematicBreak']);

/**
 * The markdown that the components returned: written as it is, not escaped like the text of the pages.
 * @type {WeakSet<Nodes>}
 */
const MARKDOWN = new WeakSet();

/**
 * The places of the empty elements of a page (`<span></span>`): nothing in the markdown, but they separate the title
 * from a level 2 heading, which is then not a subtitle (like in the docs of Storybook). Dropped once read.
 * @type {WeakSet<Nodes>}
 */
const EMPTY = new WeakSet();

/**
 * @param {string} value
 * @returns {Html}
 */
function raw(value) {
    /** @type {Html} */
    const node = { type: 'html', value };
    MARKDOWN.add(node);
    return node;
}

/**
 * @param {string} value
 * @returns {string}
 */
const escapeText = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * @param {string} value
 * @returns {string}
 */
const escapeAttribute = (value) => escapeText(value).replace(/"/g, '&quot;');

/**
 * Serialise the props of a React element to an HTML attribute string.
 * @param {Record<string, unknown>} props The element props (without `children`).
 * @returns {string} The serialised attributes, each prefixed with a space.
 */
function formatAttributes(props) {
    return Object.entries(props)
        .filter(([, value]) => value != null && value !== false)
        .map(([key, value]) =>
            value === true
                ? ` ${ATTRIBUTE_NAMES[key] ?? key}`
                : ` ${ATTRIBUTE_NAMES[key] ?? key}="${escapeAttribute(String(value))}"`
        )
        .join('');
}

/**
 * Call a function component. The strings it returns are markdown, written as they are, unless they are its own
 * children (a component that returns its children, like `LinkTo`): text of the page.
 * @template T
 * @param {ReactElement<Props>} vnode
 * @param {(node: ReactNode, markdown: boolean) => T} convert How a node is converted, and whether it is markdown.
 * @returns {T[]}
 */
function renderComponent(vnode, convert) {
    const type = /** @type {(props: Props) => ReactNode} */ (vnode.type);
    const result = Reflect.apply(type, null, [vnode.props]);
    const children = vnode.props.children;
    if (result === children) {
        return [convert(result, false)];
    }
    if (Array.isArray(result)) {
        return result.map((item) => convert(item, item !== children));
    }
    return [convert(result, true)];
}

/**
 * Serialise a React virtual node back to raw HTML, preserving its tags. Used for
 * elements (tables, details) that have no faithful Markdown equivalent. Block
 * elements are indented onto their own lines; inline content stays on one line.
 * @param {ReactNode} vnode The React virtual node to serialise.
 * @param {number} [depth] The current indentation depth.
 * @param {boolean} [markdown] Whether the strings are the markdown that a component returned.
 * @returns {string} The HTML string representation of the virtual node.
 */
function renderToHtml(vnode, depth = 0, markdown = false) {
    if (typeof vnode === 'string' || typeof vnode === 'number' || typeof vnode === 'bigint') {
        return markdown ? String(vnode) : escapeText(String(vnode));
    }
    if (Array.isArray(vnode)) {
        return vnode.map((child) => renderToHtml(child, depth, markdown)).join('');
    }
    if (isElement(vnode)) {
        if (typeof vnode.type === 'function') {
            return renderComponent(vnode, (node, markdown) => renderToHtml(node, depth, markdown)).join('');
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
 * The phrasing content of nodes: the blocks in a paragraph give their content.
 * @param {Nodes[]} nodes
 * @returns {PhrasingContent[]}
 */
function toPhrasing(nodes) {
    return nodes.flatMap((node) => {
        if (node.type === 'code') {
            return [{ type: 'inlineCode', value: node.value }];
        }
        if (node.type === 'html' || !FLOW_NODES.has(node.type)) {
            return [/** @type {PhrasingContent} */ (node)];
        }
        return 'children' in node ? toPhrasing(/** @type {Nodes[]} */ (node.children)) : [];
    });
}

/**
 * Whether a node is a block: the markdown of a component is a block when it has more than one line.
 * @param {Nodes} node
 * @returns {boolean}
 */
const isFlow = (node) =>
    EMPTY.has(node)
        ? false
        : node.type === 'html' && MARKDOWN.has(node)
          ? node.value.includes('\n')
          : FLOW_NODES.has(node.type);

/**
 * Whether a node is white space or a line break.
 * @param {PhrasingContent} node
 * @returns {boolean}
 */
const isBlank = (node) => node.type === 'break' || (node.type === 'text' && !node.value.trim());

/**
 * The blocks of nodes: the phrasing content between the blocks becomes paragraphs, without the white space around
 * (the new lines between the elements of a page).
 * @param {Nodes[]} nodes
 * @returns {RootContent[]}
 */
function toFlow(nodes) {
    /** @type {RootContent[]} */
    const blocks = [];
    /** @type {PhrasingContent[]} */
    let run = [];
    const flush = () => {
        let content = run.filter((node) => node.type !== 'text' || node.value);
        run = [];
        // An empty element is a block of its own only when it is alone.
        if (content.some((node) => !EMPTY.has(node) && !isBlank(node))) {
            content = content.filter((node) => !EMPTY.has(node));
        }
        // The white space and the line breaks around a paragraph are not part of it.
        while (content.length && isBlank(content[0])) {
            content.shift();
        }
        while (content.length && isBlank(/** @type {PhrasingContent} */ (content.at(-1)))) {
            content.pop();
        }
        const first = content[0];
        if (first?.type === 'text') {
            first.value = first.value.trimStart();
        }
        const last = content.at(-1);
        if (last?.type === 'text') {
            last.value = last.value.trimEnd();
        }
        if (!content.length) {
            return;
        }
        // The markdown of a component alone is a block of its own.
        if (content.length === 1 && content[0].type === 'html') {
            blocks.push(content[0]);
            return;
        }
        blocks.push({ type: 'paragraph', children: content });
    };
    for (const node of nodes) {
        if (!isFlow(node)) {
            run.push(/** @type {PhrasingContent} */ (node));
            continue;
        }
        flush();
        if (node.type === 'html') {
            // Without the blank lines around the markdown of a component: the blocks are joined by one.
            const value = trimBlankLines(node.value);
            if (value) {
                blocks.push({ ...node, value });
            }
            continue;
        }
        blocks.push(/** @type {RootContent} */ (node));
    }
    flush();
    return blocks;
}

/**
 * The text of a node, without its markup.
 * @param {ReactNode} vnode
 * @returns {string}
 */
function textOf(vnode) {
    if (typeof vnode === 'string' || typeof vnode === 'number' || typeof vnode === 'bigint') {
        return String(vnode);
    }
    if (Array.isArray(vnode)) {
        return vnode.map(textOf).join('');
    }
    if (isElement(vnode)) {
        return textOf(vnode.props.children);
    }
    return '';
}

/**
 * The nodes of a value, flattened like the children of React.
 * @param {ReactNode} vnode
 * @returns {ReactNode[]}
 */
const childrenOf = (vnode) => [vnode].flat(Number.POSITIVE_INFINITY);

/**
 * Convert a React virtual node to mdast nodes.
 * @param {ReactNode} vnode The React virtual node to convert.
 * @param {boolean} [markdown] Whether the strings are the markdown that a component returned.
 * @returns {Nodes[]}
 */
function toMdast(vnode, markdown = false) {
    if (typeof vnode === 'string' || typeof vnode === 'number' || typeof vnode === 'bigint') {
        const value = String(vnode);
        if (!value) {
            return [];
        }
        return [markdown ? raw(value) : { type: 'text', value }];
    }
    if (Array.isArray(vnode)) {
        return vnode.flatMap((child) => toMdast(child, markdown));
    }
    if (!isElement(vnode)) {
        return [];
    }
    if (typeof vnode.type === 'function') {
        return renderComponent(vnode, toMdast).flat();
    }
    const props = vnode.props;
    const children = () => toMdast(props.children);
    const phrasing = () => toPhrasing(children());
    switch (vnode.type) {
        // The headings keep their level here: `subtitled` changes them in a page with a subtitle.
        case 'h1':
        case 'h2':
        case 'h3':
        case 'h4':
        case 'h5':
        case 'h6':
            return [
                { type: 'heading', depth: /** @type {1|2|3|4|5|6} */ (Number(vnode.type[1])), children: phrasing() },
            ];
        case 'p':
            return [{ type: 'paragraph', children: phrasing() }];
        case 'strong':
        case 'b':
            return [{ type: 'strong', children: phrasing() }];
        case 'em':
        case 'i':
            return [{ type: 'emphasis', children: phrasing() }];
        case 'del':
        case 's':
            return [{ type: 'delete', children: phrasing() }];
        case 'a':
            return [{ type: 'link', url: props.href ?? '', title: props.title ?? null, children: phrasing() }];
        case 'img':
            return [{ type: 'image', url: props.src ?? '', alt: props.alt ?? '', title: props.title ?? null }];
        case 'br':
            return [{ type: 'break' }];
        case 'hr':
            return [{ type: 'thematicBreak' }];
        case 'blockquote':
            return [{ type: 'blockquote', children: /** @type {any} */ (toFlow(children())) }];
        case 'pre': {
            const code = childrenOf(props.children).find((child) => isElement(child) && child.type === 'code');
            const className = isElement(code) ? code.props.className : undefined;
            const lang = className?.startsWith('language-') ? className.slice('language-'.length) : null;
            // Without the new line at the end of the code: the one before the closing fence.
            const value = textOf(isElement(code) ? code.props.children : props.children).replace(/\r?\n$/, '');
            return [{ type: 'code', lang, value }];
        }
        case 'code':
            return [{ type: 'inlineCode', value: textOf(props.children) }];
        case 'ul':
        case 'ol': {
            /** @type {ListItem[]} */
            const items = childrenOf(props.children)
                .filter((child) => isElement(child) && child.type === 'li')
                .map((child) => {
                    const item = /** @type {ReactElement<Props>} */ (child);
                    // The items of a loose list have paragraphs, separated by a blank line.
                    const spread = childrenOf(item.props.children).some((node) => isElement(node) && node.type === 'p');
                    return {
                        type: 'listItem',
                        spread,
                        children: /** @type {any} */ (toFlow(toMdast(item.props.children))),
                    };
                });
            const ordered = vnode.type === 'ol';
            return [
                {
                    type: 'list',
                    ordered,
                    start: ordered ? Number(props.start ?? 1) : null,
                    spread: items.some((item) => item.spread),
                    children: items,
                },
            ];
        }
        // Elements without a faithful Markdown equivalent: keep the raw HTML.
        case 'table':
            return [{ type: 'html', value: renderToHtml(vnode) }];
        // The content of a disclosure is markdown, between blank lines (like GitHub reads it): only its tags and its
        // summary are HTML.
        case 'details': {
            const nodes = childrenOf(props.children);
            const summary = nodes.find((child) => isElement(child) && child.type === 'summary');
            const { children: _, ...attributes } = props;
            return [
                {
                    type: 'html',
                    value: `<details${formatAttributes(attributes)}>${summary ? `\n${renderToHtml(summary)}` : ''}`,
                },
                ...toFlow(toMdast(nodes.filter((child) => child !== summary))),
                { type: 'html', value: '</details>' },
            ];
        }
        default: {
            const nodes = children();
            if (nodes.length || typeof vnode.type !== 'string' || VOID_ELEMENTS.has(vnode.type)) {
                return nodes;
            }
            /** @type {Html} */
            const empty = { type: 'html', value: '' };
            EMPTY.add(empty);
            return [empty];
        }
    }
}

/**
 * The text after a line break starts on its own line: without the new line of the source.
 * @param {Nodes} node
 */
function trimBreaks(node) {
    if (!('children' in node)) {
        return;
    }
    node.children.forEach((child, index) => {
        const next = node.children[index + 1];
        if (child.type === 'break' && next?.type === 'text') {
            next.value = next.value.replace(/^[ \t]*\r?\n[ \t]*/, '');
        }
        trimBreaks(child);
    });
}

/**
 * The text, escaped where it would be markdown. An `&` is escaped only before what reads as a character reference
 * (`&amp;`): `Drag&Drop` stays as it is.
 * @type {Handle}
 */
const text = (node, parent, state, info) =>
    defaultHandlers
        .text(node, parent, state, info)
        .replace(/(^|[^\\])((?:\\\\)*)\\&(?!#|[A-Za-z][A-Za-z0-9]*;)/g, '$1$2&');

/**
 * Drops the places of the empty elements.
 * @param {Nodes} node
 */
function dropEmpty(node) {
    if ('children' in node) {
        node.children = /** @type {any} */ (node.children.filter((child) => !EMPTY.has(child)));
        node.children.forEach(dropEmpty);
    }
}

/**
 * The headings of a page with a subtitle (a level 2 heading right after the title, without even an empty element between them): the subtitle, and every level 2
 * heading, is a bold paragraph, for a better preview in GitHub and VS Code, and the rest of the headings go up a level,
 * not to skip one. A page without a subtitle keeps its headings, sections of level 2 included.
 * @param {Root} tree
 */
function subtitled(tree) {
    const title = tree.children.findIndex((node) => node.type === 'heading' && node.depth === 1);
    const next = tree.children[title + 1];
    dropEmpty(tree);
    if (title === -1 || next?.type !== 'heading' || next.depth !== 2) {
        return;
    }
    /** @param {Nodes} node */
    const visit = (node) => {
        if (!('children' in node)) {
            return;
        }
        node.children = node.children.map((child) => {
            if (child.type !== 'heading' || child.depth === 1) {
                visit(child);
                return child;
            }
            if (child.depth === 2) {
                return { type: 'paragraph', children: [{ type: 'strong', children: child.children }] };
            }
            return { ...child, depth: /** @type {1|2|3|4|5} */ (child.depth - 1) };
        });
    };
    visit(tree);
}

/**
 * Convert a React virtual node to a Markdown string.
 * @param {ReactNode} vnode The React virtual node to convert.
 * @returns {string} The Markdown string representation of the virtual node.
 */
export function renderToString(vnode) {
    /** @type {Root} */
    const tree = { type: 'root', children: toFlow(toMdast(vnode)) };
    subtitled(tree);
    trimBreaks(tree);
    return toMarkdown(tree, {
        bullet: '-',
        emphasis: '*',
        strong: '*',
        fence: '`',
        rule: '-',
        listItemIndent: 'one',
        handlers: { text },
        extensions: [gfmStrikethroughToMarkdown()],
    });
}
