import { defineComponent, h, ref } from 'vue';
import { levelOf } from '../values.js';
import { Copyable } from './copyable.js';
import { contrastIn } from './measure.js';
import { useComputed } from './page.js';

/** @type {import('vue').PropType<string[]>} */
const NAMES = Array;

/** `<ColorMatrix :text="['--color-text']" :background="['--color-surface']" />`: every text color on every background. */
export const ColorMatrix = defineComponent({
    name: 'ColorMatrix',
    props: {
        text: { type: NAMES, required: true },
        background: { type: NAMES, required: true },
    },
    setup(props) {
        /** @type {import('vue').Ref<HTMLElement | undefined>} */
        const root = ref();
        const ratios = ref(/** @type {(number | undefined)[]} */ ([]));
        useComputed(() => {
            ratios.value = [...(root.value?.querySelectorAll('.vp-dtcg-pair') ?? [])].map((pair) =>
                contrastIn(pair, pair)
            );
        });
        return () =>
            h('table', { ref: root, class: ['vp-dtcg-table', 'vp-dtcg-matrix'] }, [
                h('caption', { class: 'visually-hidden' }, 'Contrast of the text colors on the backgrounds'),
                h(
                    'thead',
                    h('tr', [
                        h('th', { scope: 'col' }, 'Text / Background'),
                        ...props.background.map((name) => h('th', { scope: 'col' }, h(Copyable, { text: name }))),
                    ])
                ),
                h(
                    'tbody',
                    props.text.map((text, row) =>
                        h('tr', { key: text }, [
                            h('th', { scope: 'row' }, h(Copyable, { text })),
                            ...props.background.map((background, column) => {
                                const ratio = ratios.value[row * props.background.length + column];
                                return h('td', { key: background }, [
                                    h(
                                        'span',
                                        {
                                            class: 'vp-dtcg-pair',
                                            style: { color: `var(${text})`, background: `var(${background})` },
                                            'aria-hidden': 'true',
                                        },
                                        'Ag'
                                    ),
                                    ratio
                                        ? h('span', { class: 'vp-dtcg-note' }, `${ratio}:1, ${levelOf(ratio)}`)
                                        : null,
                                ]);
                            }),
                        ])
                    )
                ),
            ]);
    },
});
