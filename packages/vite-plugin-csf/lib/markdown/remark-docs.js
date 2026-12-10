/**
 * Remark plugin with the two markdown extensions of VitePress the docs use:
 *
 * - code groups: a `::: code-group` line, fenced blocks whose info string ends with a `[label]`, and a closing `:::`.
 *   They become `<CodeGroup items="…" />`.
 * - GitHub-flavored alerts: a blockquote starting with `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or
 *   `[!CAUTION]`. They become `<Alert type="note">…</Alert>`.
 *
 * `CodeGroup` and `Alert` are not imported: every renderer of the docs (the workbench, and the markdown export) passes
 * them to the page as MDX `components`.
 */

/**
 * An mdast node: the types of mdast are not a dependency of the package.
 * @typedef {any} Node
 */

/** @type {readonly string[]} */
export const ALERTS = ['note', 'tip', 'important', 'warning', 'caution'];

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
 * The remark plugin: code groups and alerts become MDX blocks.
 * @returns {(tree: Node) => void}
 */
export default function remarkDocs() {
    return (tree) => {
        /** @type {Node[]} */
        const children = [];
        /** @type {Node[]} */
        const nodes = tree.children ?? [];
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
            const converted = alert(node);
            if (converted) {
                children.push(converted);
                continue;
            }
            children.push(node);
        }
        tree.children = children;
    };
}
