import { defineComponent, h, onBeforeUnmount, ref } from 'vue';

/** How the grids of the page show their tokens. */
export const view = ref(/** @type {'cards' | 'list'} */ ('cards'));

const VIEWS = /** @type {const} */ ([
    ['cards', 'Cards'],
    ['list', 'List'],
]);

/** `<TokenViewSwitch />`: shows the grids of the page as cards or as tables. */
export const TokenViewSwitch = defineComponent({
    name: 'TokenViewSwitch',
    setup() {
        // A page without the switch shows cards.
        onBeforeUnmount(() => {
            view.value = 'cards';
        });
        return () =>
            h(
                'div',
                { class: 'vp-dtcg-switch', role: 'group', 'aria-label': 'View of the tokens' },
                VIEWS.map(([value, label]) =>
                    h(
                        'button',
                        {
                            type: 'button',
                            'aria-pressed': view.value === value ? 'true' : 'false',
                            onClick: () => {
                                view.value = value;
                            },
                        },
                        label
                    )
                )
            );
    },
});
