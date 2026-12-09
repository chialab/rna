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

    test('ignores the fences inside a longer fence, and the tilde fences', () => {
        const parsed = parseMdx(`
import * as Stories from './button.stories';

<Meta of={Stories} />

\`\`\`\`mdx
\`\`\`js
import * as Fake from './fake.stories';
\`\`\`
import * as Other from './other.stories';
<Meta title="Nope" />
\`\`\`\`

~~~~
import * as Tilde from './tilde.stories';
~~~
~~~~
`);
        expect(parsed.of).toBe('./button.stories');
        expect(parsed.title).toBeUndefined();
        expect(parsed.namespaces).toEqual({ Stories: './button.stories' });
    });

    test('ignores an unclosed fence until the end of the page', () => {
        const parsed = parseMdx(`<Meta title="Home" />

\`\`\`js
import * as Fake from './fake.stories';
`);
        expect(parsed.title).toBe('Home');
        expect(parsed.namespaces).toEqual({});
    });

    test('reads the attributes of Meta with a > in their values', () => {
        expect(parseMdx(`<Meta title="Components > Button" tags={['a>b']} />`)).toMatchObject({
            title: 'Components > Button',
            tags: ['a>b'],
        });
        expect(parseMdx(`<Meta\n    tags={['beta']}\n    title='A > B'\n>`).title).toBe('A > B');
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
