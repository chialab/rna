/**
 * @typedef {import('./types.js').AccessibilityNode} AccessibilityNode
 */

/**
 * @typedef {Object} AXValue
 * @property {unknown} [value]
 * @property {{ backendDOMNodeId: number }[]} [relatedNodes]
 */

/**
 * A node of the accessibility tree, in the DevTools protocol.
 * @typedef {Object} AXNode
 * @property {string} nodeId
 * @property {boolean} ignored
 * @property {string} [parentId]
 * @property {string[]} [childIds]
 * @property {number} [backendDOMNodeId]
 * @property {AXValue} [role]
 * @property {AXValue} [name]
 * @property {AXValue} [description]
 * @property {AXValue} [value]
 * @property {{ name: string; value: AXValue }[]} [properties]
 */

const BOOLEANS = ['focused', 'disabled', 'selected', 'expanded', 'required', 'readonly', 'modal', 'multiselectable'];
const NUMBERS = ['level', 'valuemin', 'valuemax'];

/** The roles of the rendering, which repeat the text of their parent. */
const RENDERING_ROLES = new Set(['InlineTextBox', 'LineBreak', 'ListMarker']);

/**
 * @param {unknown} value
 * @returns {boolean | 'mixed'}
 */
function toTristate(value) {
    return value === 'mixed' ? 'mixed' : value === true || value === 'true';
}

/**
 * @param {AXNode} node
 * @param {string[]} path The roles that contain it.
 * @param {Map<number, AXNode>} byDomNode
 * @returns {AccessibilityNode}
 */
function toNode(node, path, byDomNode) {
    /** @type {AccessibilityNode} */
    const result = {
        role: String(node.role?.value ?? 'none'),
        name: String(node.name?.value ?? '').trim(),
        path,
    };
    const states = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (result));
    if (node.description?.value) {
        result.description = String(node.description.value);
    }
    if (node.value?.value !== undefined) {
        result.value = String(node.value.value);
    }
    for (const { name, value } of node.properties ?? []) {
        if (BOOLEANS.includes(name)) {
            states[name] = toTristate(value.value);
        } else if (NUMBERS.includes(name)) {
            states[name] = Number(value.value);
        } else if (name === 'checked' || name === 'pressed') {
            states[name] = toTristate(value.value);
        } else if (name === 'invalid') {
            result.invalid = value.value !== 'false';
        } else if (name === 'hasPopup') {
            result.hasPopup = String(value.value);
        } else if (name === 'activedescendant') {
            const active = byDomNode.get(value.relatedNodes?.[0]?.backendDOMNodeId ?? -1);
            if (active) {
                result.active = toNode(active, [], byDomNode);
            }
        }
    }
    return result;
}

/**
 * The accessibility tree in reading order, without the ignored nodes and the ones that only group others.
 * @param {AXNode[]} nodes
 * @returns {AccessibilityNode[]}
 */
function flatten(nodes) {
    const byId = new Map(nodes.map((node) => [node.nodeId, node]));
    const byDomNode = new Map(nodes.map((node) => [node.backendDOMNodeId ?? -1, node]));
    /** @type {AccessibilityNode[]} */
    const result = [];
    /**
     * @param {AXNode} node
     * @param {string[]} path
     */
    const visit = (node, path) => {
        const role = String(node.role?.value ?? 'none');
        if (RENDERING_ROLES.has(role)) {
            return;
        }
        const included = !node.ignored && role !== 'none' && role !== 'generic';
        // The focus on an element with no role is reported: it is a defect that the tests have to see.
        if (included || node.properties?.some(({ name, value }) => name === 'focused' && value.value)) {
            result.push(toNode(node, path, byDomNode));
        }
        const childPath = included ? [...path, role] : path;
        for (const id of node.childIds ?? []) {
            const child = byId.get(id);
            if (child) {
                visit(child, childPath);
            }
        }
    };
    const root = nodes.find((node) => !node.parentId);
    if (root) {
        visit(root, []);
    }
    return result.filter((node) => node.role !== 'RootWebArea');
}

/**
 * Read the accessibility tree of the page of the tests from the DevTools protocol, which only Chromium supports.
 * @param {import('playwright').Page} page
 * @returns {Promise<AccessibilityNode[]>}
 */
export async function readTree(page) {
    const session = await page.context().newCDPSession(page);
    try {
        const { frameTree } = await session.send('Page.getFrameTree');
        // Vitest runs the tests in an iframe of its page.
        const { nodes } = await session.send('Accessibility.getFullAXTree', {
            frameId: (frameTree.childFrames?.[0] ?? frameTree).frame.id,
        });
        return flatten(nodes);
    } finally {
        await session.detach();
    }
}
