import { defineComponent, h, onBeforeUnmount, ref } from 'vue';

const COPY = 'M9 9h11v11H9zM5 15H4V4h11v1';
const DONE = 'M4 12l5 5L20 6';

/** @param {string} path */
const icon = (path) =>
    h(
        'svg',
        {
            class: 'vp-dtcg-icon',
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            'stroke-width': '2',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'aria-hidden': 'true',
        },
        h('path', { d: path })
    );

/** A text that is copied by a click, which is then announced. */
export const Copyable = defineComponent({
    name: 'DtcgCopyable',
    props: {
        text: { type: String, required: true },
        /** A button with the icon only, for a value that is not written on the card: it is the title of the button. */
        value: { type: Boolean, default: false },
    },
    setup(props) {
        const copied = ref(false);
        /** @type {ReturnType<typeof setTimeout> | undefined} */
        let timeout;
        const copy = async () => {
            await navigator.clipboard.writeText(props.text);
            copied.value = true;
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                copied.value = false;
            }, 2000);
        };
        onBeforeUnmount(() => clearTimeout(timeout));
        return () =>
            h('span', { class: 'vp-dtcg-copyable' }, [
                h(
                    'button',
                    {
                        type: 'button',
                        class: ['vp-dtcg-copy', { 'vp-dtcg-copy-value': props.value }],
                        title: `Copy ${props.text}`,
                        'aria-label': props.value ? `Copy value ${props.text}` : undefined,
                        onClick: copy,
                    },
                    [
                        props.value ? null : h('span', { class: 'vp-dtcg-copy-text' }, props.text),
                        icon(copied.value ? DONE : COPY),
                    ]
                ),
                h('span', { role: 'status', class: 'vp-dtcg-copied' }, copied.value ? 'Copied' : ''),
            ]);
    },
});
