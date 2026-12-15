import { defineComponent, h, ref } from 'vue';
import { levelOf } from '../values.js';

const CHECK = 'M4 12l5 5L20 6';
const CROSS = 'M6 6l12 12M18 6L6 18';

/** The lowest contrast of WCAG AA for a normal text. */
const AA = 4.5;

/** The result of a contrast check as an icon: success or failure, with the ratio and the level on hover and focus. */
export const ContrastBadge = defineComponent({
    name: 'DtcgContrast',
    props: { ratio: { type: Number, required: true } },
    setup(props) {
        const dismissed = ref(false);
        const restore = () => {
            dismissed.value = false;
        };
        return () => {
            const passes = props.ratio >= AA;
            const result = `${props.ratio}:1, ${levelOf(props.ratio)}`;
            return h(
                'span',
                {
                    class: [
                        'vp-dtcg-status',
                        passes ? 'vp-dtcg-status-pass' : 'vp-dtcg-status-fail',
                        { 'vp-dtcg-status-dismissed': dismissed.value },
                    ],
                    tabindex: 0,
                    role: 'img',
                    'aria-label': `Contrast ${result}`,
                    onKeydown: (/** @type {KeyboardEvent} */ event) => {
                        if (event.key === 'Escape') {
                            dismissed.value = true;
                        }
                    },
                    onMouseleave: restore,
                    onBlur: restore,
                },
                [
                    h(
                        'svg',
                        {
                            viewBox: '0 0 24 24',
                            fill: 'none',
                            stroke: 'currentColor',
                            'stroke-width': '3',
                            'stroke-linecap': 'round',
                            'stroke-linejoin': 'round',
                            'aria-hidden': 'true',
                        },
                        h('path', { d: passes ? CHECK : CROSS })
                    ),
                    h('span', { class: 'vp-dtcg-status-tip', 'aria-hidden': 'true' }, result),
                ]
            );
        };
    },
});
