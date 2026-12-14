import { tokens } from 'virtual:dtcg/tokens';
import { defineComponent, h, ref } from 'vue';
import { textOf, valueIn } from '../values.js';
import { Copyable } from './copyable.js';
import { useComputed } from './page.js';
import { TYPES } from './previews.js';

/** The types of card whose value is a color, shown as a swatch. */
const SWATCHES = new Set(['color', 'background']);

/** `<Token name="--color-primary" />`: a design token cited in a sentence, with its value on hover and focus. */
export const Token = defineComponent({
    name: 'DtcgToken',
    props: {
        /** The custom property, `--color-primary`. */
        name: { type: String, default: undefined },
        /** The id of a token of the DTCG files. */
        token: { type: String, default: undefined },
        /** `color` shows the swatch of a custom property. */
        type: { type: String, default: undefined },
    },
    setup(props) {
        /** @type {import('vue').Ref<HTMLElement | undefined>} */
        const root = ref();
        const computed = ref('');
        const dismissed = ref(false);
        const { isDark } = useComputed(() => {
            if (root.value && props.name) {
                computed.value = getComputedStyle(root.value).getPropertyValue(props.name).trim();
            }
        });
        const restore = () => {
            dismissed.value = false;
        };
        return () => {
            const found = props.token ? tokens.find(({ id }) => id === props.token) : undefined;
            const current = found ? valueIn(found, isDark.value) : undefined;
            const value = current ? textOf(current) : computed.value;
            const type = props.type ?? (found ? TYPES[found.type] : undefined);
            const swatch = type && SWATCHES.has(type) ? (props.name ? `var(${props.name})` : value) : undefined;
            return h(
                'span',
                {
                    ref: root,
                    class: ['vp-dtcg-inline', { 'vp-dtcg-inline-dismissed': dismissed.value }],
                    onKeydown: (/** @type {KeyboardEvent} */ event) => {
                        if (event.key === 'Escape') {
                            dismissed.value = true;
                        }
                    },
                    onMouseleave: restore,
                    onFocusout: restore,
                },
                [
                    swatch
                        ? h('span', { class: 'vp-dtcg-swatch', style: { background: swatch }, 'aria-hidden': 'true' })
                        : null,
                    h(Copyable, { text: props.name ?? props.token ?? '' }),
                    value ? h('span', { class: 'vp-dtcg-inline-value' }, value) : null,
                ]
            );
        };
    },
});
