import { describe, expect, it, vi } from 'vitest';

// The modules of the plugins of the markdown, which this test does not need.
vi.mock('virtual:csf/project', () => ({ project: {} }));
vi.mock('virtual:custom-elements', () => ({ keys: [], load: async () => undefined }));

import { ArgTypes, CodeGroup, LinkTo } from '../lib/markdown.js';

describe('the markdown blocks of the site', () => {
    it('writes the components of the theme', () => {
        expect(ArgTypes({ of: 'my-button' })).toBe('\n<ArgTypes of="my-button" />\n');
        expect(LinkTo({ kind: 'Forms/Button', story: 'Primary', children: 'the button' })).toBe(
            '<LinkTo kind="Forms/Button" story="Primary">the button</LinkTo>'
        );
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
