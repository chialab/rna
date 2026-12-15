import { tokens } from 'virtual:dtcg/tokens';
import { defineComponent, h, inject, onBeforeUnmount, provide, reactive, ref } from 'vue';
import { textOf, valueIn } from '../values.js';
import { ContrastBadge } from './contrast-badge.js';
import { Copyable } from './copyable.js';
import { contrastIn, pixelsOf } from './measure.js';
import { useComputed } from './page.js';
import { LENGTHS, previewOf, SAMPLE, styleOf, TYPES, TYPOGRAPHY } from './previews.js';

/**
 * @import { InjectionKey, Ref } from 'vue'
 * @import { TokenType } from './previews.js'
 */

/**
 * @typedef {object} Swatch
 * @property {Ref<HTMLElement | undefined>} card The element of the card.
 * @property {(() => string | undefined)[]} texts The CSS colors of the texts nested in it.
 * @property {() => TokenType | undefined} type How the card is shown.
 */

/**
 * The swatch that a color card is nested in, and the colors of the texts nested in it.
 * @type {InjectionKey<Swatch>}
 */
const SWATCH = Symbol('dtcg-swatch');

/**
 * Cards of the design tokens: a CSS custom property or a DTCG token shown as what it is (a swatch, a shadow, a radius, a
 * sample of text…), with its name and its value, both copied by a click. What the browser computes is shown too: the
 * pixels of a length, and, for a text color nested in a swatch, its contrast with it: an icon of success or failure,
 * with the ratio beside the value.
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
        const contrast = ref(/** @type {number | undefined} */ (undefined));
        /** The texts nested in this card, when it is a swatch. */
        const texts = reactive(/** @type {(() => string | undefined)[]} */ ([]));
        const swatch = inject(SWATCH, undefined);
        const found = () => (props.token ? tokens.find(({ id }) => id === props.token) : undefined);
        const typeOf = () => {
            const token = found();
            return /** @type {TokenType | undefined} */ (props.type ?? (token && TYPES[token.type]));
        };
        /** The swatch that this card is a text color on. */
        const nestedIn = () =>
            typeOf() === 'color' && swatch?.type() === 'background' ? swatch.card.value : undefined;
        const read = () => {
            if (!card.value) {
                return;
            }
            if (props.name) {
                computed.value = getComputedStyle(card.value).getPropertyValue(props.name).trim();
            }
            pixels.value = pixelsOf(card.value, typeOf());
            const swatchCard = nestedIn();
            contrast.value = swatchCard ? contrastIn(card.value, swatchCard) : undefined;
        };
        const { isDark } = useComputed(read);
        provide(SWATCH, { card, texts, type: typeOf });
        const cssOf = () => {
            const token = found();
            const current = token ? valueIn(token, isDark.value) : undefined;
            return typeof current === 'string' ? current : props.name ? `var(${props.name})` : undefined;
        };
        if (swatch && typeOf() === 'color' && swatch.type() === 'background') {
            swatch.texts.push(cssOf);
            onBeforeUnmount(() => {
                swatch.texts.splice(swatch.texts.indexOf(cssOf), 1);
            });
        }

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
            /** On a swatch the name is written, and the value is the title of a second button that copies it. */
            const names = (
                /** @type {string} */ name,
                /** @type {string | undefined} */ text,
                /** @type {import('vue').VNode | null} */ result = null
            ) =>
                h('div', { class: 'vp-dtcg-names' }, [
                    h(Copyable, { text: name }),
                    result,
                    text ? h(Copyable, { text, value: true }) : null,
                ]);
            const notes = [
                pixels.value && pixels.value !== value
                    ? h('span', { class: 'vp-dtcg-note' }, `= ${pixels.value}`)
                    : null,
                props.token && !token ? h('span', { class: 'vp-dtcg-note' }, 'Unknown token') : null,
                token?.deprecated ? h('span', { class: 'vp-dtcg-note' }, 'Deprecated') : null,
            ];
            if (nestedIn()) {
                // A text color on a swatch: the swatch shows a sample of it, here is its name and its result.
                return h('div', { ref: card, class: ['vp-dtcg-row'], style: styleOf(type, shown) }, [
                    h('div', { class: 'vp-dtcg-row-text' }, [
                        names(label, value, contrast.value ? h(ContrastBadge, { ratio: contrast.value }) : null),
                        ...notes,
                    ]),
                ]);
            }
            return h(
                'div',
                {
                    ref: card,
                    class: ['vp-dtcg-token', `vp-dtcg-token-${type ?? 'plain'}`],
                    style: styleOf(type, shown),
                },
                [
                    type === 'background'
                        ? h(
                              'div',
                              { class: 'vp-dtcg-specimen-area', 'aria-hidden': 'true' },
                              texts.map((css, index) =>
                                  h(
                                      'span',
                                      { key: index, class: 'vp-dtcg-specimen-text', style: { color: css() } },
                                      'Ag'
                                  )
                              )
                          )
                        : null,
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
                    h(
                        'div',
                        { class: type === 'background' ? 'vp-dtcg-plate' : 'vp-dtcg-caption' },
                        type === 'background'
                            ? [names(label, value), ...notes]
                            : [h(Copyable, { text: label }), value ? h(Copyable, { text: value }) : null, ...notes]
                    ),
                    slots.default?.(),
                ]
            );
        };
    },
});
