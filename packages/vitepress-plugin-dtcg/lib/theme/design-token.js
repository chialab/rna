import { tokens } from 'virtual:dtcg/tokens';
import { defineComponent, h, ref } from 'vue';
import { levelOf, textOf, valueIn } from '../values.js';
import { Copyable } from './copyable.js';
import { pixelsOf, swatchContrastsOf } from './measure.js';
import { useComputed } from './page.js';
import { LENGTHS, previewOf, SAMPLE, styleOf, TYPES, TYPOGRAPHY } from './previews.js';

/**
 * @import { TokenType } from './previews.js'
 */

/**
 * Cards of the design tokens: a CSS custom property or a DTCG token shown as what it is (a swatch, a shadow, a radius, a
 * sample of text…), with its name and its value, both copied by a click. What the browser computes is shown too: the
 * pixels of a length, and, at the foot of a swatch, the contrast of the text color nested in it.
 */

export const DesignToken = defineComponent({
    name: 'DesignToken',
    props: {
        /** The custom property, `--color-primary`. */
        name: { type: String, default: undefined },
        /** The id of a token of the DTCG files, `color.brand.primary`. */
        token: { type: String, default: undefined },
        /** How to show it. */
        type: { type: String, default: undefined },
        /** The value to show, in place of the one of the token or of the property. */
        value: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        /** @type {import('vue').Ref<HTMLElement | undefined>} */
        const card = ref();
        const computed = ref('');
        const pixels = ref(/** @type {string | undefined} */ (undefined));
        const contrasts = ref(/** @type {number[]} */ ([]));
        const found = () => (props.token ? tokens.find(({ id }) => id === props.token) : undefined);
        const typeOf = () => {
            const token = found();
            return /** @type {TokenType | undefined} */ (props.type ?? (token && TYPES[token.type]));
        };
        const read = () => {
            if (!card.value) {
                return;
            }
            if (props.name) {
                computed.value = getComputedStyle(card.value).getPropertyValue(props.name).trim();
            }
            pixels.value = pixelsOf(card.value, typeOf());
            contrasts.value = typeOf() === 'background' ? swatchContrastsOf(card.value) : [];
        };
        const { isDark } = useComputed(read);

        return () => {
            const token = found();
            const type = typeOf();
            const current = token ? valueIn(token, isDark.value) : undefined;
            const reference = props.name ? `var(${props.name})` : undefined;
            let shown = typeof current === 'string' ? current : reference;
            if (token?.type === 'gradient' && !props.name) {
                shown = `linear-gradient(to right, ${shown})`;
            }
            const value = props.value ?? (current ? textOf(current) : computed.value);
            const label = props.name ?? props.token ?? '';
            return h(
                'div',
                {
                    ref: card,
                    class: ['vp-dtcg-token', `vp-dtcg-token-${type ?? 'plain'}`],
                    style: styleOf(type, shown),
                },
                [
                    previewOf(type, typeof current === 'string' ? current : computed.value, label),
                    type && LENGTHS.has(type)
                        ? h('span', { class: 'vp-dtcg-probe', style: { width: 'var(--vp-dtcg-token)' } })
                        : null,
                    type && TYPOGRAPHY.has(type)
                        ? h(
                              'p',
                              {
                                  class: 'vp-dtcg-sample',
                                  style: typeof current === 'object' ? current : undefined,
                              },
                              SAMPLE
                          )
                        : null,
                    h('div', { class: type === 'background' ? 'vp-dtcg-plate' : 'vp-dtcg-caption' }, [
                        h(Copyable, { text: label }),
                        value ? h(Copyable, { text: value }) : null,
                        pixels.value && pixels.value !== value
                            ? h('span', { class: 'vp-dtcg-note' }, `= ${pixels.value}`)
                            : null,
                        props.token && !token ? h('span', { class: 'vp-dtcg-note' }, 'Unknown token') : null,
                        token?.deprecated ? h('span', { class: 'vp-dtcg-note' }, 'Deprecated') : null,
                    ]),
                    slots.default?.(),
                    contrasts.value.length
                        ? h(
                              'div',
                              { class: 'vp-dtcg-footer' },
                              contrasts.value.map((ratio) => h('span', `Contrast ${ratio}:1, ${levelOf(ratio)}`))
                          )
                        : null,
                ]
            );
        };
    },
});
