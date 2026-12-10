import { describe, expect, it, vi } from 'vitest';

// The modules of the plugins of the markdown, which this test does not need.
vi.mock('virtual:csf/project', () => ({ project: {} }));
vi.mock('virtual:custom-elements', () => ({ keys: [], load: async () => undefined }));

import { ArgTypes, CodeGroup, DesignToken, LinkTo, TokenGrid } from '../lib/markdown.js';

describe('the markdown blocks of the site', () => {
    it('writes the components of the theme, with their attributes escaped', () => {
        expect(ArgTypes({ of: 'my-button' })).toBe('\n<ArgTypes of="my-button" />\n');
        expect(DesignToken({ name: '--a"b', type: 'background' })).toBe(
            '<DesignToken name="--a&quot;b" type="background" />'
        );
        expect(LinkTo({ kind: 'Forms/Button', story: 'Primary', children: 'the button' })).toBe(
            '<LinkTo kind="Forms/Button" story="Primary">the button</LinkTo>'
        );
        expect(TokenGrid({ list: true, children: 'tokens' })).toBe('\n<TokenGrid list>\ntokens\n</TokenGrid>\n');
    });

    it('writes the code groups of VitePress, with fences longer than the ones in the code', () => {
        const items = JSON.stringify([
            { label: 'npm', lang: 'sh', code: 'npm i' },
            { label: 'md', lang: 'md', code: '```js\nx\n```' },
        ]);
        expect(CodeGroup({ items })).toBe(
            '\n::: code-group\n\n```sh [npm]\nnpm i\n```\n\n````md [md]\n```js\nx\n```\n````\n\n:::\n'
        );
    });
});
