import { describe, expect, it, vi } from 'vitest';

vi.mock('virtual:dtcg/tokens', () => ({
    tokens: [
        {
            id: 'color.brand',
            type: 'color',
            value: 'white',
            description: 'Primary | actions',
            contexts: { theme: { light: 'white', dark: 'black' } },
        },
    ],
}));

import { ColorMatrix, DesignToken, Token, TokenGrid, TokenTable } from '../lib/blocks.js';

describe('the markdown blocks', () => {
    it('writes the components, with their attributes escaped and their text for the machines', () => {
        expect(DesignToken({ name: '--a"b', type: 'background' })).toEqual([
            '<DesignToken name="--a&quot;b" type="background" />',
            '\n<llm-only>\n\n`--a"b`\n\n</llm-only>\n',
        ]);
        expect(TokenGrid({ list: true, children: 'tokens' })).toEqual(['<TokenGrid list>', 'tokens', '</TokenGrid>']);
    });

    it('keeps the nested cards inside their card', () => {
        const [open, , children, close] = DesignToken({ token: 'color.brand', children: 'nested' });
        expect([open, children, close]).toEqual(['<DesignToken token="color.brand">', 'nested', '</DesignToken>']);
    });

    it('writes a table of the tokens of a group for the machines, with a column for every context', () => {
        const [tag, text] = TokenTable({ group: 'color' });
        expect(tag).toBe('<TokenTable group="color" />');
        expect(text).toContain('| Token | theme: light | theme: dark | Description |');
        expect(text).toContain('| `color.brand` | `white` | `black` | Primary \\| actions |');
    });

    it('binds the lists of custom properties of a table and of a matrix', () => {
        const [table, names] = TokenTable({ names: ['--a', '--b'], type: 'size' });
        expect(table).toBe('<TokenTable :names="[&quot;--a&quot;,&quot;--b&quot;]" type="size" />');
        expect(names).toContain('- `--a`');
        const [matrix, colors] = ColorMatrix({ text: ['--a'], background: ['--b'] });
        expect(matrix).toBe('<ColorMatrix :text="[&quot;--a&quot;]" :background="[&quot;--b&quot;]" />');
        expect(colors).toContain('Backgrounds: `--b`.');
    });

    it('keeps a token cited in a sentence on its line', () => {
        expect(Token({ name: '--a', type: 'color' }).join('')).toBe(
            '<Token name="--a" type="color" /><llm-only>`--a`</llm-only>'
        );
    });
});
