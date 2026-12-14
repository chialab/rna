import { defineComponent, Fragment, h } from 'vue';
import { TokenList } from './token-table.js';
import { view } from './view.js';

/**
 * @import { VNode } from 'vue'
 */

/**
 * The props of the cards of a grid, nested ones included.
 * @param {VNode[]} nodes
 * @returns {Record<string, string>[]}
 */
function cardsOf(nodes) {
    return nodes.flatMap((node) => {
        if (node.type === Fragment) {
            return cardsOf(/** @type {VNode[]} */ (node.children));
        }
        if (/** @type {{ name?: string }} */ (node.type).name !== 'DesignToken') {
            return [];
        }
        const slots = /** @type {{ default?: () => VNode[] } | null} */ (node.children);
        return [/** @type {Record<string, string>} */ (node.props), ...cardsOf(slots?.default?.() ?? [])];
    });
}

/** `<TokenGrid list>`: a grid of design tokens, or a list when their samples are wide. */
export const TokenGrid = defineComponent({
    name: 'TokenGrid',
    props: { list: { type: Boolean, default: false } },
    setup(props, { slots }) {
        return () =>
            view.value === 'list'
                ? h(TokenList, { cards: cardsOf(slots.default?.() ?? []) })
                : h('div', { class: props.list ? 'vp-dtcg-list' : 'vp-dtcg-grid' }, slots.default?.());
    },
});
