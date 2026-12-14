import { tokens } from 'virtual:dtcg/tokens';
import { useData } from 'vitepress';
import { defineComponent, h, ref } from 'vue';
import { contextsOf, groupOf, textOf, valueIn } from '../values.js';
import { Copyable } from './copyable.js';
import { useComputed } from './page.js';
import { previewOf as cardPreviewOf, LENGTHS, styleOf, TYPES, TYPOGRAPHY } from './previews.js';

/**
 * @import { Token } from '../tokens.js'
 * @import { TokenType } from './previews.js'
 */

const SPECIMEN = 'Lorem ipsum dolor sit amet';

/**
 * The CSS of the preview of a token, `undefined` for the types without one.
 * @param {Token} token
 * @param {boolean} dark
 * @returns {Record<string, string> | undefined}
 */
function previewOf(token, dark) {
    const value = valueIn(token, dark);
    if (typeof value !== 'string') {
        return value;
    }
    switch (token.type) {
        case 'color':
            return { background: value };
        case 'gradient':
            return { background: `linear-gradient(to right, ${value})` };
        case 'shadow':
            return { boxShadow: value };
        case 'border':
            return { border: value };
        case 'dimension':
            return { width: value };
        case 'fontFamily':
            return { fontFamily: value };
        case 'fontWeight':
            return { fontWeight: value };
        default:
            return undefined;
    }
}

/** The types of the cards that have a preview of the table. */
const TABLE_TYPES = {
    background: 'color',
    color: 'color',
    border: 'border',
    shadow: 'shadow',
    spacing: 'dimension',
    family: 'fontFamily',
    weight: 'fontWeight',
    typography: 'typography',
};

/**
 * The preview of a cell: the one of the table for its types, the one of the cards for the others.
 * @param {string | undefined} type The type of the card.
 * @param {string | Record<string, string>} value The CSS of the token.
 * @param {string} text The value as text.
 * @param {string} label The name of the token.
 */
function cellOf(type, value, text, label) {
    if (type && TYPOGRAPHY.has(type)) {
        const style = typeof value === 'string' ? styleOf(/** @type {TokenType} */ (type), value) : value;
        return h('div', { class: 'vp-dtcg-specimen', style, 'aria-hidden': 'true' }, SPECIMEN);
    }
    if (type === 'radius') {
        return h('div', { class: 'vp-dtcg-preview-radius', style: { borderRadius: value }, 'aria-hidden': 'true' });
    }
    const flat = type && /** @type {Record<string, string>} */ (TABLE_TYPES)[type];
    if (flat && typeof value === 'string') {
        const style = previewOf({ id: label, type: flat, value }, false);
        return h('div', { class: `vp-dtcg-preview-${flat}`, style, 'aria-hidden': 'true' });
    }
    const preview = cardPreviewOf(/** @type {TokenType | undefined} */ (type), text, label);
    if (!preview || typeof value !== 'string') {
        return undefined;
    }
    return h('div', { class: 'vp-dtcg-preview', style: { '--vp-dtcg-token': value } }, [
        preview,
        type && LENGTHS.has(type)
            ? h('span', { class: 'vp-dtcg-probe', style: { width: 'var(--vp-dtcg-token)' } })
            : null,
    ]);
}

/** A row of a custom property, whose value only the browser knows. */
const PropertyRow = defineComponent({
    name: 'DtcgPropertyRow',
    props: {
        name: { type: String, required: true },
        type: { type: String, default: undefined },
    },
    setup(props) {
        /** @type {import('vue').Ref<HTMLElement | undefined>} */
        const row = ref();
        const value = ref('');
        useComputed(() => {
            if (row.value) {
                value.value = getComputedStyle(row.value).getPropertyValue(props.name).trim();
            }
        });
        return () =>
            h('tr', { ref: row }, [
                h('td', cellOf(props.type, `var(${props.name})`, value.value, props.name)),
                h('th', { scope: 'row' }, h(Copyable, { text: props.name })),
                h('td', value.value ? h(Copyable, { text: value.value }) : undefined),
            ]);
    },
});

/**
 * @param {string} caption
 * @param {string[]} header
 * @param {import('vue').VNode[]} rows
 */
const table = (caption, header, rows) =>
    h('table', { class: 'vp-dtcg-table' }, [
        h('caption', { class: 'visually-hidden' }, caption),
        h(
            'thead',
            h(
                'tr',
                header.map((label) => h('th', { scope: 'col' }, label))
            )
        ),
        h('tbody', rows),
    ]);

/** The tokens of the cards of a grid, in a table. */
export const TokenList = defineComponent({
    name: 'DtcgTokenList',
    props: {
        cards: { type: /** @type {import('vue').PropType<Record<string, string>[]>} */ (Array), required: true },
    },
    setup(props) {
        const { isDark } = useData();
        return () =>
            table(
                'Design tokens',
                ['Preview', 'Token', 'Value'],
                props.cards.map(({ name, token, type }) => {
                    if (name) {
                        return h(PropertyRow, { key: name, name, type });
                    }
                    const found = tokens.find(({ id }) => id === token);
                    const value = found ? valueIn(found, isDark.value) : '';
                    return h('tr', { key: token }, [
                        h('td', found ? cellOf(type ?? TYPES[found.type], value, textOf(value), found.id) : undefined),
                        h('th', { scope: 'row' }, h(Copyable, { text: token ?? '' })),
                        h('td', found ? h(Copyable, { text: textOf(value) }) : 'Unknown token'),
                    ]);
                })
            );
    },
});

/**
 * `<TokenTable group="color" />`: the tokens of a group of the DTCG files, all of them without a group.
 * `<TokenTable :names="['--font-size-1']" type="size" />`: custom properties instead.
 */
export const TokenTable = defineComponent({
    name: 'TokenTable',
    props: {
        /** `color`, or `color.brand`. */
        group: { type: String, default: undefined },
        /** Custom properties, `--font-size-1`. */
        names: { type: /** @type {import('vue').PropType<string[]>} */ (Array), default: undefined },
        /** How to show them, or the tokens in place of their `$type`. */
        type: { type: String, default: undefined },
    },
    setup(props) {
        const { isDark } = useData();
        return () => {
            if (props.names) {
                return table(
                    'Custom properties',
                    ['Preview', 'Token', 'Value'],
                    props.names.map((name) => h(PropertyRow, { key: name, name, type: props.type }))
                );
            }
            const rows = groupOf(tokens, props.group);
            if (!rows.length) {
                return h('p', props.group ? `No tokens in the group ${props.group}.` : 'No tokens.');
            }
            const columns = contextsOf(rows);
            const values = columns.length
                ? columns
                : [{ label: 'Value', valueOf: (/** @type {Token} */ token) => token.value }];
            const descriptionOf = (/** @type {Token} */ token) =>
                [token.description, typeof token.deprecated === 'string' ? token.deprecated : '']
                    .filter(Boolean)
                    .join(' ');
            const described = rows.some(descriptionOf);
            return table(
                `Design tokens ${props.group ?? ''}`.trim(),
                ['Preview', 'Token', ...values.map(({ label }) => label), ...(described ? ['Description'] : [])],
                rows.map((token) => {
                    const value = valueIn(token, isDark.value);
                    const type = props.type ?? TYPES[token.type];
                    return h('tr', { key: token.id }, [
                        h(
                            'td',
                            // The card types have no gradient of their own: a background takes only a whole one.
                            !props.type && token.type === 'gradient'
                                ? h('div', {
                                      class: 'vp-dtcg-preview-gradient',
                                      style: previewOf(token, isDark.value),
                                      'aria-hidden': 'true',
                                  })
                                : cellOf(type, value, textOf(value), token.id)
                        ),
                        h('th', { scope: 'row' }, [
                            h(Copyable, { text: token.id }),
                            token.aliasOf ? h('span', { class: 'vp-dtcg-note' }, `→ ${token.aliasOf}`) : null,
                            token.deprecated ? h('span', { class: 'vp-dtcg-note' }, 'Deprecated') : null,
                        ]),
                        ...values.map((column) => h('td', h(Copyable, { text: textOf(column.valueOf(token)) }))),
                        described ? h('td', descriptionOf(token)) : null,
                    ]);
                })
            );
        };
    },
});
