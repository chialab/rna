import { storyOf } from '@chialab/vite-plugin-csf/markdown/blocks';
import { renderToString } from '@chialab/vite-plugin-csf/markdown/render';

/**
 * @import { CanvasStory } from '@chialab/vite-plugin-csf/markdown/blocks'
 */

/** @typedef {Parameters<typeof renderToString>[0]} Children */

/**
 * The markdown blocks of the pages of the site (the `components` of `@chialab/vite-plugin-csf-markdown`): the blocks
 * that show something live are the components of the theme, the others are markdown that VitePress renders.
 */

/**
 * A value in an attribute of a component of the markdown.
 * @param {unknown} value
 */
const attribute = (value) =>
    String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * A fenced block of code: its fence is longer than the backtick fences in the code.
 * @param {string} code
 * @param {string} info
 */
function fenced(code, info) {
    const longest = Math.max(2, ...[...code.matchAll(/`+/g)].map(([match]) => match.length));
    const fence = '`'.repeat(longest + 1);
    return `${fence}${info}\n${code}\n${fence}`;
}

/**
 * `<Canvas of={Stories.Primary} />`: the story live (`<Story>` of the theme).
 * @param {{ of?: CanvasStory }} props
 */
export const Canvas = ({ of }) => {
    const id = of ? storyOf(of).id : undefined;
    return id ? `\n<Story of="${attribute(id)}" />\n` : null;
};

/**
 * `<ArgTypes of="my-button" />`: the API of the element (`<ArgTypes>` of the theme).
 * @param {{ of?: string }} props
 */
export const ArgTypes = ({ of }) => (of ? `\n<ArgTypes of="${attribute(of)}" />\n` : null);

/**
 * `::: code-group` of the markdown: the code groups of VitePress.
 * @param {{ items: string }} props
 */
export const CodeGroup = ({ items }) => {
    const list = /** @type {{ label: string; lang: string; code: string }[]} */ (JSON.parse(items));
    return `\n::: code-group\n\n${list.map(({ label, lang, code }) => fenced(code, `${lang} [${label}]`)).join('\n\n')}\n\n:::\n`;
};

/**
 * `<LinkTo kind="Forms/Button" story="Primary">…</LinkTo>`: a link to a docs page or to a story (`<LinkTo>` of the
 * theme).
 * @param {{ kind?: string; story?: string; children?: Children }} props
 */
export const LinkTo = ({ kind = '', story, children }) =>
    `<LinkTo kind="${attribute(kind)}"${story ? ` story="${attribute(story)}"` : ''}>${renderToString(children).trim()}</LinkTo>`;

/**
 * `<DesignToken name="--color-primary" type="background" />`: the card of a design token (`<DesignToken>` of the
 * theme).
 * @param {{ name: string; type?: string; value?: string }} props
 */
export const DesignToken = ({ name, type, value }) =>
    `<DesignToken name="${attribute(name)}"${type ? ` type="${attribute(type)}"` : ''}${value ? ` value="${attribute(value)}"` : ''} />`;

/**
 * `<TokenGrid list>`: a grid (or a list) of design tokens (`<TokenGrid>` of the theme).
 * @param {{ list?: boolean; children?: Children }} props
 */
export const TokenGrid = ({ list, children }) =>
    `\n<TokenGrid${list ? ' list' : ''}>\n${renderToString(children).trim()}\n</TokenGrid>\n`;
