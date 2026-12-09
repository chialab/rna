import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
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
});
