import { describe, expect, test } from 'vitest';
import { h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { renderInlineMarkdown } from '../lib/theme/inline-markdown.js';

/** @param {string} markdown */
const render = async (markdown) =>
    (await renderToString(h('p', renderInlineMarkdown(markdown)))).replace(/<!--.*?-->/g, '').slice(3, -4);

describe('renderInlineMarkdown', () => {
    test.each([
        ['Plain text.', 'Plain text.'],
        ['Use `open` or `close`.', 'Use <code>open</code> or <code>close</code>.'],
        ['``a `quoted` name``', '<code>a `quoted` name</code>'],
        [
            '**Not `safe`** and *weak* or _weak_',
            '<strong>Not <code>safe</code></strong> and <em>weak</em> or <em>weak</em>',
        ],
        ['See [the `docs`](https://example.com/a).', 'See <a href="https://example.com/a">the <code>docs</code></a>.'],
        ['[Local](/guide#top)', '<a href="/guide#top">Local</a>'],
    ])('renders %s', async (markdown, html) => {
        expect(await render(markdown)).toBe(html);
    });

    test.each([
        ['`**a** <b>`', '<code>**a** &lt;b&gt;</code>'],
        ['snake_case_name and 2 * 3 * 4', 'snake_case_name and 2 * 3 * 4'],
        ['an open ` or ** or [link', 'an open ` or ** or [link'],
        ['<img src=x>', '&lt;img src=x&gt;'],
        ['[a](javascript:alert)', '[a](javascript:alert)'],
    ])('leaves the rest as text in %s', async (markdown, html) => {
        expect(await render(markdown)).toBe(html);
    });
});
