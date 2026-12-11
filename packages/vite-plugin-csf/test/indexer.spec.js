import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { extractSources, parseCsf } from '../lib/indexer.js';
import { buildIndex } from '../lib/mdx.js';

describe('parseCsf', () => {
    test('reads the meta through an identifier and the exported stories', () => {
        const parsed = parseCsf(
            'foo.stories.tsx',
            `
            import type { Meta } from 'x';
            const meta: Meta = { title: 'Interaction/Foo', tags: ['stable'], component: 'dna-foo' };
            export default meta;
            export const FooStory = { name: 'Custom name', tags: ['new'], render: () => <dna-foo /> };
            export const OtherStory = { render: () => null };
            export function NotAnObject() {}
            `
        );
        expect(parsed).toEqual({
            title: 'Interaction/Foo',
            id: undefined,
            tags: ['stable'],
            fields: { title: 'Interaction/Foo', tags: ['stable'], component: 'dna-foo' },
            stories: [
                {
                    exportName: 'FooStory',
                    name: 'Custom name',
                    tags: ['new'],
                    fields: { name: 'Custom name', tags: ['new'] },
                },
                { exportName: 'OtherStory', name: 'Other Story', tags: [], fields: {} },
                { exportName: 'NotAnObject', name: 'Not An Object', tags: [], fields: {} },
            ],
        });
    });

    test('supports an inline default export with satisfies', () => {
        const parsed = parseCsf(
            'bar.stories.ts',
            `
            export default { title: 'A/B' } satisfies Meta;
            export const Yes = {};
            export const __helper = {};
            `
        );
        expect(parsed?.title).toBe('A/B');
        expect(parsed?.stories.map((story) => story.exportName)).toEqual(['Yes']);
    });

    test('reads the stories allowed by includeStories and excludeStories, sorted by __namedExportsOrder', () => {
        const names = (code) => parseCsf('include.stories.ts', code)?.stories.map((story) => story.exportName);
        expect(
            names(`
            export default { title: 'A/B', excludeStories: ['helper'] };
            export const helper = {};
            export const Story = {};
            `)
        ).toEqual(['Story']);
        expect(
            names(`
            export default { title: 'A/B', excludeStories: /.*Data$/ };
            export const itemsData = [];
            export const Story = {};
            `)
        ).toEqual(['Story']);
        expect(
            names(`
            export default { title: 'A/B', includeStories: /^[A-Z]/ };
            export const helper = {};
            export const Story = {};
            `)
        ).toEqual(['Story']);
        expect(
            names(`
            export default { title: 'A/B', includeStories: ['B', 'A'] };
            export const A = {};
            export const B = {};
            export const C = {};
            export const __namedExportsOrder = ['B', 'A', 'C'];
            `)
        ).toEqual(['B', 'A']);
    });

    test('reads the stories exported before their declaration', () => {
        const code = `
            const meta = { title: 'A/B' };
            export default meta;
            export { B as Primary };
            const B = { tags: ['new'], render: () => null };
            `;
        expect(parseCsf('order.stories.ts', code)?.stories).toEqual([
            { exportName: 'Primary', name: 'Primary', tags: ['new'], fields: { tags: ['new'] } },
        ]);
        expect(extractSources('order.stories.ts', code)).toEqual({ Primary: '() => null' });
    });

    test('reads the meta exported as default with a specifier', () => {
        const parsed = parseCsf(
            'spec.stories.ts',
            `
            const meta = { title: 'A/B' };
            export { meta as default };
            export const Story = {};
            `
        );
        expect(parsed?.title).toBe('A/B');
        expect(parsed?.stories.map((story) => story.exportName)).toEqual(['Story']);
    });

    test('reads the meta through an identifier with satisfies', () => {
        const parsed = parseCsf(
            'satisfies.stories.ts',
            `
            const meta = { title: 'A/B', tags: ['stable'] };
            export default meta satisfies Meta;
            export const Story = {};
            `
        );
        expect(parsed?.title).toBe('A/B');
        expect(parsed?.tags).toEqual(['stable']);
    });

    test('resolves the shorthand and identifier values of constants', () => {
        const parsed = parseCsf(
            'shorthand.stories.ts',
            `
            const title = 'A/B';
            const TAGS = ['stable'];
            const NAME = 'Custom';
            export default { title, tags: TAGS };
            export const Story = { name: NAME, tags: [NAME] };
            `
        );
        expect(parsed).toEqual({
            title: 'A/B',
            id: undefined,
            tags: ['stable'],
            fields: { title: 'A/B', tags: ['stable'] },
            stories: [
                { exportName: 'Story', name: 'Custom', tags: ['Custom'], fields: { name: 'Custom', tags: ['Custom'] } },
            ],
        });
    });

    test('reads the static fields of the tools that extend the meta and the stories', () => {
        const parsed = parseCsf(
            'fields.stories.ts',
            `
            const FILES = ['./a.test.ts', './b.test.ts'];
            export default { title: 'A/B', vitest: FILES, decorators: [() => null] };
            export const Story = { vitest: './story.test.ts', play: () => {} };
            `
        );
        expect(parsed?.fields).toEqual({ title: 'A/B', vitest: ['./a.test.ts', './b.test.ts'] });
        expect(parsed?.stories[0]?.fields).toEqual({ vitest: './story.test.ts' });
    });

    test('does not read the meta exported by name too as a story', () => {
        const code = `
            export const meta = { title: 'A/B' };
            export default meta;
            export const Story = {};
            `;
        expect(parseCsf('meta.stories.ts', code)?.stories.map((story) => story.exportName)).toEqual(['Story']);
        expect(Object.keys(extractSources('meta.stories.ts', code))).toEqual(['Story']);
    });

    test('does not read the meta exported with another name as a story', () => {
        const code = `
            const meta = { title: 'A/B' };
            export { meta as default, meta as Meta };
            export const Story = {};
            `;
        expect(parseCsf('meta.stories.ts', code)?.stories.map((story) => story.exportName)).toEqual(['Story']);
    });

    test('skips the exports of other modules', () => {
        const parsed = parseCsf(
            'reexport.stories.ts',
            `
            export default { title: 'A/B' };
            export { Other } from './other.stories';
            export * from './more.stories';
            export const Story = {};
            `
        );
        expect(parsed?.stories.map((story) => story.exportName)).toEqual(['Story']);
    });

    test('returns undefined without a default export and throws on syntax errors', () => {
        expect(parseCsf('x.stories.ts', 'export const A = {};')).toBeUndefined();
        expect(() => parseCsf('x.stories.ts', 'export default {')).toThrow();
    });
});

describe('extractSources', () => {
    test('returns the render function, or the whole story, dedented', () => {
        const sources = extractSources(
            'foo.stories.tsx',
            `export default { title: 'Foo' };
export const WithRender = {
    render: (args) => (
        <dna-foo {...args} />
    ),
};
export const Plain = { args: { a: 1 } };
`
        );
        expect(sources.WithRender).toBe('(args) => (\n    <dna-foo {...args} />\n)');
        expect(sources.Plain).toBe('{ args: { a: 1 } }');
    });
});

describe('stories entries of buildIndex', () => {
    test('combines the tags of the meta and of the stories, with the negated ones', () => {
        const root = mkdtempSync(join(tmpdir(), 'csf-index-'));
        try {
            writeFileSync(
                join(root, 'foo.stories.ts'),
                `export default { title: 'A/B', tags: ['stable', 'beta'] };
export const Released = { tags: ['!beta', 'new'] };
export const Plain = {};
`
            );
            const { entries } = buildIndex(root, ['*.stories.ts']);
            expect(entries.map(({ exportName, tags }) => ({ exportName, tags }))).toEqual([
                { exportName: 'Released', tags: ['stable', 'new'] },
                { exportName: 'Plain', tags: ['stable', 'beta'] },
            ]);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
