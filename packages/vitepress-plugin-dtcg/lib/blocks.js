/**
 * The blocks of the MDX pages: they write the components of the theme in the markdown of the page, and what they show
 * for the machines (`<llm-only>`, which the site leaves out).
 */
import { tokens } from 'virtual:dtcg/tokens';
import { contextsOf, groupOf, textOf } from './values.js';

/** @param {string} value */
const attribute = (value) =>
    value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** @param {Record<string, string | boolean | undefined>} props */
const attributes = (props) =>
    Object.entries(props)
        .filter(([, value]) => value !== undefined && value !== false)
        .map(([key, value]) => (value === true ? ` ${key}` : ` ${key}="${attribute(String(value))}"`))
        .join('');

/**
 * Attributes of values that are not text, which Vue reads as expressions.
 * @param {Record<string, unknown>} props
 */
const bound = (props) =>
    Object.entries(props)
        .map(([key, value]) => ` :${key}="${attribute(JSON.stringify(value))}"`)
        .join('');

/** @param {string[]} names */
const list = (names) => names.map((name) => `\`${name}\``).join(', ');

/** @param {string} markdown */
const forMachines = (markdown) => `\n<llm-only>\n\n${markdown}\n\n</llm-only>\n`;

/** @param {string} value */
const cell = (value) => value.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');

/**
 * `<DesignToken name="--color-primary" type="background" />` or `<DesignToken token="color.brand" />`.
 * @param {{ name?: string; token?: string; type?: string; value?: string; children?: unknown }} props
 */
export const DesignToken = ({ name, token, type, value, children }) => {
    const found = token ? tokens.find(({ id }) => id === token) : undefined;
    const shown = value ?? (found ? textOf(found.value) : undefined);
    const text = forMachines([name ?? token, shown].flatMap((part) => (part ? [`\`${part}\``] : [])).join(' '));
    const tag = `<DesignToken${attributes({ name, token, type, value })}`;
    return children ? [`${tag}>`, text, children, '</DesignToken>'] : [`${tag} />`, text];
};

/**
 * `<Token name="--color-primary" type="color" />`, in a sentence: its text for the machines stays in the line.
 * @param {{ name?: string; token?: string; type?: string }} props
 */
export const Token = ({ name, token, type }) => [
    `<Token${attributes({ name, token, type })} />`,
    `<llm-only>\`${name ?? token}\`</llm-only>`,
];

/**
 * `<TokenGrid list>`: a grid (or a list) of design tokens.
 * @param {{ list?: boolean; children?: unknown }} props
 */
export const TokenGrid = ({ list, children }) => [`<TokenGrid${attributes({ list })}>`, children, '</TokenGrid>'];

/** `<TokenViewSwitch />`: shows the grids of the page as cards or as tables. */
export const TokenViewSwitch = () => ['<TokenViewSwitch />'];

/**
 * `<TokenTable group="color" />`: the tokens of a group of the DTCG files.
 * `<TokenTable names={['--font-size-1']} type="size" />`: custom properties.
 * @param {{ group?: string; names?: string[]; type?: string }} props
 */
export const TokenTable = ({ group, names, type }) => {
    if (names) {
        return [
            `<TokenTable${bound({ names })}${attributes({ type })} />`,
            forMachines(names.map((name) => `- \`${name}\``).join('\n')),
        ];
    }
    const rows = groupOf(tokens, group);
    const columns = contextsOf(rows);
    const header = ['Token', ...(columns.length ? columns.map(({ label }) => label) : ['Value']), 'Description'];
    const table = [
        header,
        header.map(() => '---'),
        ...rows.map((token) => [
            `\`${token.id}\`${token.deprecated ? ' (deprecated)' : ''}`,
            ...(columns.length ? columns.map((column) => column.valueOf(token)) : [token.value]).map(
                (value) => `\`${textOf(value)}\``
            ),
            token.description ?? '',
        ]),
    ];
    return [
        `<TokenTable${attributes({ group, type })} />`,
        forMachines(table.map((row) => `| ${row.map(cell).join(' | ')} |`).join('\n')),
    ];
};

/**
 * `<ColorMatrix text={['--color-text']} background={['--color-surface']} />`
 * @param {{ text: string[]; background: string[] }} props
 */
export const ColorMatrix = ({ text, background }) => [
    `<ColorMatrix${bound({ text, background })} />`,
    forMachines([`Text colors: ${list(text)}.`, `Backgrounds: ${list(background)}.`].join('\n\n')),
];
