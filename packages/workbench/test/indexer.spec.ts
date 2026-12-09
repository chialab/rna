import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test, vi } from 'vitest';
import { buildDocsIndex, parseMdx } from '../src/indexer.ts';

describe('parseMdx', () => {
    test('reads Meta of namespace imports, on one or more lines', () => {
        const parsed = parseMdx(`
import { Meta } from '@chialab/workbench/blocks';
import * as ButtonStories from './dna-button.stories';

<Meta
    of={ButtonStories}
/>

# Button
`);
        expect(parsed.of).toBe('./dna-button.stories');
        expect(parsed.title).toBeUndefined();
    });

    test('reads Meta title and ignores code fences', () => {
        const parsed = parseMdx(`
<Meta title="Home" tags={['stable']} />

\`\`\`tsx
import * as Fake from './fake.stories';
<Meta title="Nope" />
\`\`\`
`);
        expect(parsed.title).toBe('Home');
        expect(parsed.tags).toEqual(['stable']);
        expect(parsed.namespaces).toEqual({});
    });
});

describe('buildDocsIndex', () => {
    const root = fileURLToPath(new URL('./fixture', import.meta.url));

    test('indexes the MDX pages, with the title of their stories and their related modules', () => {
        expect(buildDocsIndex(root, ['*.mdx'])).toEqual([
            {
                id: 'fixture-button--docs',
                type: 'docs',
                title: 'Fixture/Button',
                name: 'Docs',
                importPath: '/button.mdx',
                tags: [],
                related: ['/button.stories.js'],
            },
            {
                id: 'guide-getting-started--docs',
                type: 'docs',
                title: 'Guide/Getting started',
                name: 'Docs',
                importPath: '/guide.mdx',
                tags: [],
                related: ['/button.stories.js'],
            },
            {
                id: 'home--docs',
                type: 'docs',
                title: 'Home',
                name: 'Docs',
                importPath: '/home.mdx',
                tags: [],
                related: [],
            },
        ]);
    });

    test('gives a page of stories the tags of their meta, then the ones of its Meta', () => {
        const dir = mkdtempSync(join(tmpdir(), 'workbench-indexer-'));
        try {
            writeFileSync(
                join(dir, 'button.stories.js'),
                "export default { title: 'Button', tags: ['deprecated', 'beta'] };\nexport const A = {};\n"
            );
            writeFileSync(
                join(dir, 'button.mdx'),
                "import * as Stories from './button.stories.js';\n\n<Meta of={Stories} tags={['beta', 'new']} />\n"
            );
            expect(buildDocsIndex(dir, ['*.mdx'])).toMatchObject([
                { id: 'button--docs', title: 'Button', tags: ['deprecated', 'beta', 'new'] },
            ]);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    test('skips a page whose stories module has a syntax error, with a warning', () => {
        const dir = mkdtempSync(join(tmpdir(), 'workbench-indexer-'));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
            writeFileSync(join(dir, 'broken.stories.js'), "export default { title: 'Broken' };\nexport const A = {");
            writeFileSync(
                join(dir, 'broken.mdx'),
                "import * as Stories from './broken.stories.js';\n\n<Meta of={Stories} />\n"
            );
            writeFileSync(join(dir, 'home.mdx'), '<Meta title="Home" />\n');
            expect(buildDocsIndex(dir, ['*.mdx']).map((entry) => entry.id)).toEqual(['home--docs']);
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('/broken.mdx: Unable to parse'));
        } finally {
            warn.mockRestore();
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
