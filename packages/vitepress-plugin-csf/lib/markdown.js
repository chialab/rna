import { ArgTypes as MarkdownArgTypes, storyOf } from '@chialab/vite-plugin-csf/markdown/blocks';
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
 * The headings of a block as bold text: the content that a component replaces once it runs stays out of the outline
 * of the page, whose links would lose their anchors.
 * @param {string} markdown
 */
function headingsAsText(markdown) {
    let fence = '';
    return markdown
        .split('\n')
        .map((line) => {
            const open = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
            if (open && (!fence || (open[0] === fence[0] && open.length >= fence.length))) {
                fence = fence ? '' : open;
                return line;
            }
            const heading = fence ? null : line.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
            return heading ? `**${heading[1]}**` : line;
        })
        .join('\n');
}

/**
 * A component of the theme with the markdown of the export as its content: the page has it in its HTML (for the
 * clients without JavaScript and the crawlers), and the component shows it until it has its own.
 * @param {string} name The name of the component.
 * @param {string} attributes Its attributes.
 * @param {string | null} markdown
 */
const withContent = (name, attributes, markdown) =>
    markdown?.trim()
        ? `\n<${name} ${attributes}>\n\n${markdown.trim()}\n\n</${name}>\n`
        : `\n<${name} ${attributes} />\n`;

/**
 * The source of a story as HTML: not a code block of the markdown, which VitePress would highlight, for every story of
 * every page of the site. `v-pre`, for Vue not to read its `{{ }}`.
 * @param {string} source
 */
const sourceHtml = (source) =>
    `<pre v-pre class="vp-csf-canvas-source-code"><code>${source.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</code></pre>`;

/**
 * `<Canvas of={Stories.Primary} />`: the story live (`<Story>` of the theme), with its source.
 * @param {{ of?: CanvasStory }} props
 */
export const Canvas = ({ of }) => {
    if (!of) {
        return null;
    }
    const { id, source } = storyOf(of);
    return withContent('Story', `of="${attribute(id)}"`, source ? sourceHtml(source) : null);
};

/**
 * `<ArgTypes of="my-button" />`: the API of the element (`<ArgTypes>` of the theme), with its markdown until the theme
 * loads it.
 * @param {{ of?: string }} props
 */
export const ArgTypes = ({ of }) =>
    of
        ? withContent(
              'ArgTypes',
              `of="${attribute(of)}"`,
              headingsAsText(/** @type {string | null} */ (MarkdownArgTypes({ of })) ?? '')
          )
        : null;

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
