import { defineComponent, h, onMounted, ref } from 'vue';

/**
 * Cards of the design tokens, for the docs of a theme: a custom property shown as what it is (a swatch, a shadow, a
 * radius, a sample of text…), with its name and its value, both copied by a click. The tokens are the ones of the
 * `theme` stylesheet of the preview.
 */

/** @typedef {'color' | 'background' | 'shadow' | 'radius' | 'spacing' | 'size' | 'family' | 'weight'} TokenType */

const SAMPLE = 'Lorem ipsum dolor, sit amet consectetur adipisicing elit.';

/**
 * The CSS property that shows a token of the given type on the card (`--vp-csf-token` for the bar of a spacing).
 * @type {Record<TokenType, string>}
 */
const PROPERTIES = {
    background: 'background',
    color: 'color',
    shadow: 'box-shadow',
    radius: 'border-radius',
    spacing: '--vp-csf-token',
    size: 'font-size',
    family: 'font-family',
    weight: 'font-weight',
};

/** The types of tokens shown with a sample of text. */
const TYPOGRAPHY = new Set(['size', 'family', 'weight']);

/**
 * A text that is copied by a click.
 * @param {{ text: string }} props
 */
const Copyable = ({ text }) =>
    h(
        'button',
        {
            type: 'button',
            class: 'vp-csf-token-copy',
            title: `Copy ${text}`,
            onClick: () => navigator.clipboard.writeText(text),
        },
        text
    );

/** `<DesignToken name="--color-primary" type="background" />`: the card of a design token. */
export const DesignToken = defineComponent({
    name: 'DesignToken',
    props: {
        /** The custom property, `--color-primary`. */
        name: { type: String, required: true },
        /** How to show it. */
        type: { type: String, default: undefined },
        /** The value to show, in place of the computed one. */
        value: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        /** @type {import('vue').Ref<HTMLElement | undefined>} */
        const card = ref();
        const computed = ref('');
        onMounted(() => {
            computed.value = card.value ? getComputedStyle(card.value).getPropertyValue(props.name).trim() : '';
        });
        return () => {
            const type = /** @type {TokenType | undefined} */ (props.type);
            const property = type ? PROPERTIES[type] : undefined;
            const value = props.value ?? computed.value;
            return h(
                'div',
                {
                    ref: card,
                    class: ['vp-csf-token', `vp-csf-token-${type ?? 'plain'}`],
                    style: property ? { [property]: `var(${props.name})` } : undefined,
                },
                [
                    type === 'spacing' ? h('div', { class: 'vp-csf-token-bar' }) : null,
                    type && TYPOGRAPHY.has(type) ? h('p', { class: 'vp-csf-token-sample' }, SAMPLE) : null,
                    h('div', { class: type === 'background' ? 'vp-csf-token-plate' : 'vp-csf-token-caption' }, [
                        Copyable({ text: props.name }),
                        value ? Copyable({ text: value }) : null,
                    ]),
                    slots.default?.(),
                ]
            );
        };
    },
});

/** `<TokenGrid list>`: a grid of design tokens, or a list when their samples are wide. */
export const TokenGrid = defineComponent({
    name: 'TokenGrid',
    props: { list: { type: Boolean, default: false } },
    setup(props, { slots }) {
        return () => h('div', { class: props.list ? 'vp-csf-token-list' : 'vp-csf-token-grid' }, slots.default?.());
    },
});
