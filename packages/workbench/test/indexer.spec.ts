import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ResolvedConfig, ViteDevServer } from 'vite';
import { describe, expect, test, vi } from 'vitest';
import indexerPlugin, { buildDocsIndex, parseMdx } from '../src/indexer.ts';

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

describe('indexerPlugin', () => {
    const root = fileURLToPath(new URL('./fixture', import.meta.url));

    test('builds the docs index once, until a page or a stories module changes', () => {
        const plugin = indexerPlugin(['*.mdx']);
        (plugin.configResolved as (config: ResolvedConfig) => void)({ root } as ResolvedConfig);
        const watcher = new EventEmitter();
        (plugin.configureServer as (server: ViteDevServer) => void)({ watcher } as unknown as ViteDevServer);

        const index = plugin.api?.docsIndex();
        expect(index?.map((entry) => entry.id)).toEqual([
            'fixture-button--docs',
            'guide-getting-started--docs',
            'home--docs',
        ]);
        expect(plugin.api?.docsIndex()).toBe(index);
        watcher.emit('change', `${root}/theme.css`);
        expect(plugin.api?.docsIndex()).toBe(index);
        watcher.emit('change', `${root}/home.mdx`);
        expect(plugin.api?.docsIndex()).not.toBe(index);
        expect(plugin.api?.docsIndex()).toEqual(index);
    });
});
