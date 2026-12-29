import { load } from 'virtual:custom-elements';
import { buildReferenceIndex } from '@chialab/vite-plugin-csf/reference';
import { VPBadge } from 'vitepress/theme';
import { defineComponent, h, onMounted, shallowRef, watch } from 'vue';

/**
 * @import MarkdownIt from 'markdown-it'
 * @import { ElementReference, ReferenceItem } from '@chialab/vite-plugin-csf/reference'
 */

/**
 * The renderer of the descriptions, loaded with the first API.
 * @type {MarkdownIt | undefined}
 */
let markdown;

/**
 * The description of an item, with the reason of its deprecation, as HTML.
 * @param {ReferenceItem} item
 */
const describe = ({ description = '', deprecated }) =>
    markdown?.renderInline(typeof deprecated === 'string' ? `${description} ${deprecated}` : description) ?? '';

/**
 * `<ArgTypes of="my-button" />`: the API of an element (its attributes, properties, events, slots, CSS parts and
 * properties, methods), from the analysis of the custom elements. Until it is loaded, it shows its content: the API in
 * markdown, from the page, which is also in the HTML of the page.
 */
export default defineComponent({
    name: 'ArgTypes',
    props: { of: { type: String, required: true } },
    setup(props, { slots }) {
        /** The API of the element: `undefined` until it is loaded, `null` for an unknown element. */
        const reference = shallowRef(/** @type {ElementReference | null | undefined} */ (undefined));

        const loadReference = () => {
            const tag = props.of;
            reference.value = undefined;
            Promise.all([load(tag), import('markdown-it')])
                .then(([manifest, { default: MarkdownIt }]) => {
                    // The parser of VitePress. The HTML in the comments of the code is text, as in an editor.
                    markdown ??= new MarkdownIt({ linkify: true });
                    if (tag === props.of) {
                        reference.value = (manifest ? buildReferenceIndex(manifest)[tag] : undefined) ?? null;
                    }
                })
                .catch((error) => {
                    console.error(error);
                    reference.value = null;
                });
        };

        onMounted(loadReference);
        watch(() => props.of, loadReference);

        return () => {
            if (reference.value === undefined) {
                // Until the API is loaded (and in the HTML of the page): its markdown, from the page.
                return slots.default ? h('div', { class: 'vp-csf-argtypes-markdown' }, slots.default()) : null;
            }
            if (!reference.value?.sections.length) {
                return h('p', { class: 'vp-csf-muted' }, 'This component has no documented API.');
            }
            return h(
                'div',
                { class: 'vp-csf-argtypes' },
                reference.value.sections.map((section) => {
                    const typed = section.items.some((item) => item.type);
                    const defaults = section.items.some((item) => item.default !== undefined);
                    return h('section', [
                        h('h4', { id: `api-${props.of}-${section.id}` }, section.title),
                        h(
                            'div',
                            {
                                class: 'vp-csf-argtypes-scroll',
                                role: 'region',
                                'aria-label': section.title,
                                tabindex: 0,
                            },
                            [
                                h('table', [
                                    h('thead', [
                                        h('tr', [
                                            h('th', 'Name'),
                                            h('th', 'Description'),
                                            typed ? h('th', section.id === 'methods' ? 'Signature' : 'Type') : null,
                                            defaults ? h('th', 'Default') : null,
                                        ]),
                                    ]),
                                    h(
                                        'tbody',
                                        section.items.map((/** @type {ReferenceItem} */ item) =>
                                            h('tr', [
                                                h('td', [
                                                    h('code', item.name),
                                                    item.attribute && item.attribute !== item.name
                                                        ? h('span', { class: 'vp-csf-muted' }, [
                                                              ' ',
                                                              h('code', `[${item.attribute}]`),
                                                          ])
                                                        : null,
                                                    item.deprecated
                                                        ? h(VPBadge, { type: 'danger', text: 'deprecated' })
                                                        : null,
                                                ]),
                                                h('td', { innerHTML: describe(item) }),
                                                typed ? h('td', item.type ? h('code', item.type) : '-') : null,
                                                defaults
                                                    ? h(
                                                          'td',
                                                          item.default !== undefined ? h('code', item.default) : '-'
                                                      )
                                                    : null,
                                            ])
                                        )
                                    ),
                                ]),
                            ]
                        ),
                    ]);
                })
            );
        };
    },
});
