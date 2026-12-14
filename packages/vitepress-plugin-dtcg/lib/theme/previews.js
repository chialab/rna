import { defineComponent, h, ref } from 'vue';
import { curveOf } from '../values.js';

/**
 * @typedef {'color' | 'background' | 'border' | 'shadow' | 'radius' | 'spacing' | 'size' | 'family' | 'weight' | 'typography' | 'line-height' | 'letter-spacing' | 'easing' | 'duration' | 'transition' | 'outline' | 'stroke' | 'border-width' | 'gap' | 'padding' | 'margin' | 'columns' | 'opacity' | 'breakpoint' | 'z-index' | 'icon'} TokenType
 */

export const SAMPLE = 'Lorem ipsum dolor, sit amet consectetur adipisicing elit.';

/**
 * The CSS property that shows a token of the given type on the card. The other types show it in a preview of their own,
 * which reads it from `--vp-dtcg-token`.
 * @type {Partial<Record<TokenType, string>>}
 */
const PROPERTIES = {
    background: 'background',
    color: 'color',
    border: 'border',
    shadow: 'box-shadow',
    radius: 'border-radius',
    size: 'font-size',
    family: 'font-family',
    weight: 'font-weight',
    'line-height': 'line-height',
    'letter-spacing': 'letter-spacing',
};

/** The types of tokens shown with a sample of text. */
export const TYPOGRAPHY = new Set(['size', 'family', 'weight', 'typography', 'line-height', 'letter-spacing']);

/**
 * How to show a DTCG token, by its `$type`.
 * @type {Record<string, TokenType>}
 */
export const TYPES = {
    color: 'background',
    gradient: 'background',
    border: 'border',
    shadow: 'shadow',
    dimension: 'spacing',
    fontFamily: 'family',
    fontWeight: 'weight',
    typography: 'typography',
    duration: 'duration',
    cubicBezier: 'easing',
    transition: 'transition',
    strokeStyle: 'stroke',
};

/**
 * @param {TokenType | undefined} type
 * @param {string | undefined} value The CSS of the token, `var(--name)` for a custom property.
 * @returns {Record<string, string> | undefined}
 */
export function styleOf(type, value) {
    return type && value ? { [PROPERTIES[type] ?? '--vp-dtcg-token']: value } : undefined;
}

/** A sample that moves only when asked to. */
const Motion = defineComponent({
    name: 'DtcgMotion',
    props: {
        type: { type: String, required: true },
        label: { type: String, required: true },
    },
    setup(props) {
        const plays = ref(0);
        return () =>
            h('div', { class: ['vp-dtcg-motion', `vp-dtcg-motion-${props.type}`] }, [
                h(
                    'button',
                    {
                        type: 'button',
                        class: 'vp-dtcg-play',
                        'aria-label': `Play ${props.label}`,
                        onClick: () => plays.value++,
                    },
                    'Play'
                ),
                h('span', { class: 'vp-dtcg-track', 'aria-hidden': 'true' }, [
                    // A new element starts the animation over.
                    h('span', { key: plays.value, class: ['vp-dtcg-runner', { 'vp-dtcg-playing': plays.value }] }),
                ]),
            ]);
    },
});

/** @param {string} value */
function curve(value) {
    const points = curveOf(value);
    if (!points) {
        return null;
    }
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = points.map((point) => point * 100);
    return h('svg', { class: 'vp-dtcg-curve', viewBox: '-4 -30 108 160', 'aria-hidden': 'true' }, [
        h('path', { class: 'vp-dtcg-curve-frame', d: 'M0 0V100H100' }),
        h('path', { d: `M0 100C${x1} ${100 - y1} ${x2} ${100 - y2} 100 0` }),
    ]);
}

/** The types whose value is a length, measured by the browser on an element as wide as it. */
export const LENGTHS = new Set(['gap', 'padding', 'margin', 'breakpoint', 'icon', 'border-width']);

/**
 * What a card of the given type draws above its name and value.
 * @param {TokenType | undefined} type
 * @param {string} value The value of the token, as text.
 * @param {string} label The name of the token.
 */
export function previewOf(type, value, label) {
    const box = () => h('span', { class: 'vp-dtcg-box' });
    const hidden = (/** @type {string} */ name, /** @type {import('vue').VNode[]} */ children = []) =>
        h('div', { class: name, 'aria-hidden': 'true' }, children);
    switch (type) {
        case 'spacing':
            return hidden('vp-dtcg-bar');
        case 'easing':
            return [curve(value), h(Motion, { type, label })];
        case 'duration':
        case 'transition':
            return h(Motion, { type, label });
        case 'outline':
            return h('div', { class: 'vp-dtcg-ring', 'aria-hidden': 'true' }, 'Focus');
        case 'stroke':
        case 'border-width':
            return hidden(`vp-dtcg-line-${type}`);
        case 'gap':
            return hidden('vp-dtcg-gap', [box(), box()]);
        case 'padding':
        case 'margin':
            return hidden(`vp-dtcg-${type}`, [box()]);
        case 'columns': {
            const count = Math.min(Number.parseInt(value, 10) || 0, 24);
            return hidden('vp-dtcg-columns', Array.from({ length: count }, box));
        }
        case 'opacity':
            return hidden('vp-dtcg-checker', [box()]);
        case 'breakpoint':
            return hidden('vp-dtcg-viewport');
        case 'z-index':
            return hidden('vp-dtcg-layers', [box(), box(), h('span', { class: 'vp-dtcg-box' }, value)]);
        case 'icon':
            return h('svg', { class: 'vp-dtcg-glyph-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [
                h('path', { d: 'M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.7 5.7 21.5l1.6-7.2L2 9.6 9 9z' }),
            ]);
        default:
            return null;
    }
}
