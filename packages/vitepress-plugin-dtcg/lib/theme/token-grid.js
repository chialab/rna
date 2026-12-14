import { defineComponent, h } from 'vue';

/** `<TokenGrid list>`: a grid of design tokens, or a list when their samples are wide. */
export const TokenGrid = defineComponent({
    name: 'TokenGrid',
    props: { list: { type: Boolean, default: false } },
    setup(props, { slots }) {
        return () => h('div', { class: props.list ? 'vp-dtcg-list' : 'vp-dtcg-grid' }, slots.default?.());
    },
});
