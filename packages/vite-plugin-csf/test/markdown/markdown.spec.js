import { evaluate } from '@mdx-js/mdx';
import { createElement } from 'react';
import * as runtime from 'react/jsx-runtime';
import { describe, expect, it } from 'vitest';
import { renderToString } from '../../lib/markdown/markdown.js';

/**
 * The markdown of an MDX page.
 * @param {string} source
 * @param {Record<string, unknown>} [components]
 * @returns {Promise<string>}
 */
async function render(source, components = {}) {
    const { default: MDXContent } = await evaluate(source, runtime);
    return renderToString(MDXContent({ components }));
}

describe('renderToString', () => {
    it('writes the subtitle of a page as bold text, and the other headings a level up', async () => {
        expect(await render('# Title\n\n## Lead\n\n### Section\n\n#### Part\n\n## More\n\nText.')).toBe(
            '# Title\n\n**Lead**\n\n## Section\n\n### Part\n\n**More**\n\nText.\n'
        );
    });

    it('keeps the headings of a page without a subtitle', async () => {
        expect(await render('# Title\n\nIntro.\n\n## Section\n\n### Part\n\nText.')).toBe(
            '# Title\n\nIntro.\n\n## Section\n\n### Part\n\nText.\n'
        );
        // An empty element between the title and the heading: like in the docs of Storybook, no subtitle.
        expect(await render('# Title\n\n<span></span>\n\n## Section\n\nA <span></span> word.')).toBe(
            '# Title\n\n## Section\n\nA  word.\n'
        );
    });

    it('writes inline code with backticks', async () => {
        expect(await render('Use `` a`b `` here.')).toBe('Use ``a`b`` here.\n');
    });

    it('writes a code block that contains a fence with a longer fence', async () => {
        const markdown = await render('````md\n```js\nx\n```\n````');
        expect(markdown).toBe('````md\n```js\nx\n```\n````\n');
    });

    it('keeps the indentation and the blank lines of a code block', async () => {
        const markdown = await render('```js\n    indented();\n\n\n\nafter();\n```');
        expect(markdown).toBe('```js\n    indented();\n\n\n\nafter();\n```\n');
    });

    it('writes loose and nested lists', async () => {
        expect(await render('- one\n\n- two')).toBe('- one\n\n- two\n');
        expect(await render('- one\n  - nested\n- two')).toBe('- one\n  - nested\n- two\n');
        expect(await render('1. one\n2. two')).toBe('1. one\n2. two\n');
    });

    it('escapes the text', async () => {
        expect(await render('\\*not emphasis\\* and \\# not a heading')).toBe(
            '\\*not emphasis\\* and # not a heading\n'
        );
        expect(await render('{"# not a heading"}')).toBe('\\# not a heading\n');
    });

    it('escapes an ampersand only before a character reference', async () => {
        expect(await render('Drag&Drop, {"&copy;"}')).toBe('Drag&Drop, \\&copy;\n');
    });

    it('writes the line breaks', async () => {
        expect(await render('one  \ntwo')).toBe('one\\\ntwo\n');
        expect(await render('Text.\n\n<br />\n\nMore.')).toBe('Text.\n\nMore.\n');
    });

    it('escapes the text and the attributes of the raw HTML', async () => {
        const markdown = await render(
            '<table title={\'say "hi"\'}><tr><td>a < b</td><td>{"<b>&</b>"}</td></tr></table>'
        );
        expect(markdown).toBe(
            '<table title="say &quot;hi&quot;">\n    <tr>\n        <td>a &lt; b</td>\n        <td>&lt;b&gt;&amp;&lt;/b&gt;</td>\n    </tr>\n</table>\n'
        );
    });

    it('writes the content of a disclosure as markdown, between blank lines', async () => {
        const markdown = await render(
            '<details className="notes" title={\'say "hi"\'}>\n<summary><strong>Notes</strong> a < b</summary>\n\n<div>\n\n#### Objective\n\nSome `code`:\n\n```ts\nconst a = 1;\n```\n\n</div>\n</details>'
        );
        expect(markdown).toBe(
            '<details class="notes" title="say &quot;hi&quot;">\n<summary><strong>Notes</strong> a &lt; b</summary>\n\n#### Objective\n\nSome `code`:\n\n```ts\nconst a = 1;\n```\n\n</details>\n'
        );
    });

    it('writes the markdown of the components as it is', async () => {
        const Block = () => '\n```sh\nnpm install\n```\n';
        const Inline = () => '**bold**';
        const LinkTo = ({ children }) => children;
        const markdown = await render('<Block />\n\nA <Inline /> and <LinkTo>a\\*b</LinkTo>.', {
            Block,
            Inline,
            LinkTo,
        });
        expect(markdown).toBe('```sh\nnpm install\n```\n\nA **bold** and a\\*b.\n');
    });

    it('writes the elements that the components create', async () => {
        const Token = () => createElement('p', null, createElement('code', null, '--color'), ' *text*');
        expect(await render('<Token />', { Token })).toBe('`--color` \\*text\\*\n');
    });
});
