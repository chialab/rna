/**
 * Remark plugin with the markdown extensions of VitePress the docs use:
 *
 * - code groups: a `::: code-group` line, fenced blocks whose info string ends with a `[label]`, and a closing `:::`.
 *   They become `<CodeGroup items="…" />`.
 * - custom containers: a `::: info`, `::: tip`, `::: warning`, `::: danger` or `::: details` line, with an optional
 *   title after the type, the content and a closing `:::` line. They become `<Container type="tip" title="…">…</Container>`.
 * - GitHub-flavored alerts: a blockquote starting with `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or
 *   `[!CAUTION]`. They become `<Alert type="note">…</Alert>`.
 *
 * `CodeGroup`, `Container` and `Alert` are not imported: every renderer of the docs passes them to the page as MDX
 * `components`.
 */

/**
 * An mdast node: the types of mdast are not a dependency of the package.
 * @typedef {any} Node
 */

/** @type {readonly string[]} */
export const ALERTS = ['note', 'tip', 'important', 'warning', 'caution'];

/** @type {readonly string[]} */
export const CONTAINERS = ['info', 'tip', 'warning', 'danger', 'details'];

/** The line that opens a custom container: its type and its title. */
const CONTAINER_OPEN = /^:::[ \t]*(\w+)(?:[ \t]+(.*?))?[ \t]*$/;

/**
 * @param {Node} node
 * @returns {string}
 */
const textOf = (node) => (typeof node.value === 'string' ? node.value : (node.children ?? []).map(textOf).join(''));

/**
 * @param {string} name
 * @param {string} value
 * @returns {Node}
 */
const attribute = (name, value) => ({ type: 'mdxJsxAttribute', name, value });

/**
 * @param {Node[]} nodes
 * @returns {Node}
 */
function codeGroup(nodes) {
    const items = nodes
        .filter((/** @type {Node} */ node) => node.type === 'code')
        .map((/** @type {Node} */ node) => {
            const label = /\[([^\]]+)\]/.exec(node.meta ?? '')?.[1] ?? node.lang ?? 'code';
            return { label, lang: node.lang ?? '', code: node.value };
        });
    return {
        type: 'mdxJsxFlowElement',
        name: 'CodeGroup',
        attributes: [attribute('items', JSON.stringify(items))],
        children: [],
    };
}

/**
 * `[!NOTE]` at the start of a blockquote: its type, and the blockquote without the marker.
 * @param {Node} node
 * @returns {Node | undefined}
 */
function alert(node) {
    const first = node.children?.[0];
    if (node.type !== 'blockquote' || first?.type !== 'paragraph') {
        return undefined;
    }
    const lead = first.children?.[0];
    const match = lead?.type === 'text' ? /^\[!(\w+)\][ \t]*\r?\n?/.exec(lead.value) : null;
    const kind = match?.[1]?.toLowerCase();
    if (!match || !kind || !ALERTS.includes(kind)) {
        return undefined;
    }
    lead.value = lead.value.slice(match[0].length);
    if (!lead.value) {
        first.children.shift();
    }
    const children = first.children.length ? node.children : node.children.slice(1);
    return {
        type: 'mdxJsxFlowElement',
        name: 'Alert',
        attributes: [attribute('type', kind)],
        children,
    };
}

/**
 * The paragraph that opens a custom container: its type and its title, and the paragraph without its first line (the
 * content can follow the line, with no blank line between them). The title is the text of the line, without markup.
 * @param {Node} node
 * @returns {{ type: string; title: string; rest: Node | undefined } | undefined}
 */
function containerOpening(node) {
    const nodes = node.type === 'paragraph' ? (node.children ?? []) : [];
    if (nodes[0]?.type !== 'text' || !nodes[0].value.startsWith(':::')) {
        return undefined;
    }
    // The first line ends in the first text with a line break, or with the paragraph.
    const end = nodes.findIndex((/** @type {Node} */ item) => item.type === 'text' && item.value.includes('\n'));
    const last = end === -1 ? nodes.length - 1 : end;
    const breaking = end === -1 ? undefined : nodes[end];
    const newline = breaking ? breaking.value.indexOf('\n') : -1;
    const line = [
        ...nodes.slice(0, last).map(textOf),
        breaking ? breaking.value.slice(0, newline) : textOf(nodes[last]),
    ].join('');
    const match = CONTAINER_OPEN.exec(line.trim());
    const type = match?.[1]?.toLowerCase();
    if (!match || !type || !CONTAINERS.includes(type)) {
        return undefined;
    }
    const title = match[2] ?? '';
    if (!breaking) {
        return { type, title, rest: undefined };
    }
    const children = [{ ...breaking, value: breaking.value.slice(newline + 1) }, ...nodes.slice(end + 1)];
    return { type, title, rest: { ...node, children } };
}

/**
 * A paragraph that closes a custom container: the paragraph without its last line `:::` (the content can come right
 * before it), or `null` when the paragraph is only the line.
 * @param {Node} node
 * @returns {Node | null | undefined}
 */
function containerClosing(node) {
    if (node.type !== 'paragraph') {
        return undefined;
    }
    const last = node.children?.[node.children.length - 1];
    if (last?.type !== 'text') {
        return undefined;
    }
    const match = /(^|\n)[ \t]*:::[ \t]*$/.exec(last.value);
    if (!match) {
        return undefined;
    }
    const value = last.value.slice(0, match.index);
    const children = [...node.children.slice(0, -1), ...(value ? [{ ...last, value }] : [])];
    return children.length ? { ...node, children } : null;
}

/**
 * A custom container from the node at `index`: the block and the index of its last node.
 * @param {Node[]} nodes
 * @param {number} index
 * @returns {{ block: Node; end: number } | undefined}
 */
function container(nodes, index) {
    const opening = containerOpening(nodes[index]);
    if (!opening) {
        return undefined;
    }
    /** @type {Node[]} */
    const children = [];
    for (let position = index; position < nodes.length; position++) {
        const node = position === index ? opening.rest : nodes[position];
        if (!node) {
            continue;
        }
        const closing = containerClosing(node);
        if (closing !== undefined) {
            if (closing) {
                children.push(closing);
            }
            const attributes = [attribute('type', opening.type)];
            if (opening.title) {
                attributes.push(attribute('title', opening.title));
            }
            return { block: { type: 'mdxJsxFlowElement', name: 'Container', attributes, children }, end: position };
        }
        children.push(node);
    }
    return undefined;
}

/**
 * The remark plugin: code groups, custom containers and alerts become MDX blocks.
 * @returns {(tree: Node) => void}
 */
export default function remarkDocs() {
    return (tree) => {
        tree.children = transform(tree.children ?? []);
    };
}

/**
 * The blocks of a list of nodes: of the page, or of a custom container.
 * @param {Node[]} nodes
 * @returns {Node[]}
 */
function transform(nodes) {
    /** @type {Node[]} */
    const children = [];
    for (let index = 0; index < nodes.length; index++) {
        const node = nodes[index];
        if (node.type === 'paragraph' && /^:::\s*code-group\s*$/.test(textOf(node).trim())) {
            const end = nodes.findIndex(
                (/** @type {Node} */ item, /** @type {number} */ position) =>
                    position > index && item.type === 'paragraph' && textOf(item).trim() === ':::'
            );
            if (end > index) {
                children.push(codeGroup(nodes.slice(index + 1, end)));
                index = end;
                continue;
            }
        }
        const block = container(nodes, index);
        if (block) {
            block.block.children = transform(block.block.children);
            children.push(block.block);
            index = block.end;
            continue;
        }
        const converted = alert(node);
        children.push(converted ?? node);
    }
    return children;
}
