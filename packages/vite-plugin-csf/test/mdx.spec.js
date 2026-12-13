import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test, vi } from 'vitest';
import { buildIndex, parseMdx, parseMdxTree } from '../lib/mdx.js';

/**
 * The docs entries of the index of the globs.
 * @param {string} root
 * @param {string[]} globs
 */
const buildDocsIndex = (root, globs) => buildIndex(root, globs).entries.filter((entry) => entry.type === 'docs');

describe('parseMdx', () => {
    test('reads Meta of namespace imports, on one or more lines', () => {
        const parsed = parseMdx(`
import { Meta } from '@chialab/vitepress-plugin-csf/blocks';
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
        expect(parseMdx(`<Meta\n    tags={['beta']}\n    title='A > B'\n/>`).title).toBe('A > B');
    });

    test('ignores Meta in inline code and in comments', () => {
        expect(parseMdx('Use `<Meta title="Wrong" />` to name it.\n\n<Meta title="Right" />').title).toBe('Right');
        expect(parseMdx('{/* <Meta title="Old" /> */}\n\n<Meta title="New" />').title).toBe('New');
    });

    test('reads the attributes written as expressions', () => {
        expect(parseMdx('<Meta title={"Expr"} tags={[`a`, "b"]} />')).toMatchObject({
            title: 'Expr',
            tags: ['a', 'b'],
        });
        expect(parseMdx('<Meta title={`Template`} />').title).toBe('Template');
    });

    test('reads the namespace imports among the other imports', () => {
        const parsed = parseMdx(
            "import { Meta } from 'blocks';\nimport Default, * as Stories from './a.stories';\n\n<Meta of={Stories} />\n"
        );
        expect(parsed.namespaces).toEqual({ Stories: './a.stories' });
        expect(parsed.of).toBe('./a.stories');
    });

    test('stops at the first Meta on its own line: what follows is not read', () => {
        const page =
            "import * as A from './a.stories';\n\n<Meta of={A} />\n\nimport * as B from './b.stories';\n\n<Open>\n";
        expect(parseMdx(page)).toEqual({ namespaces: { A: './a.stories' }, of: './a.stories', tags: [] });
        // The whole tree of the page has the import after it, and the unclosed tag is an error.
        expect(() => parseMdxTree(page)).toThrow();
    });

    test('reads what the tree of the page has', () => {
        const pages = [
            '<Meta title="A &amp; B &#x3E; C &copy; &notanentity; &amp" />',
            '<Meta title="Line one\n  line two" />',
            '<Meta title="crlf\r\n  next" />\r\n',
            "<Meta\n  title='multi'\n  tags={['a', 'b']}\n/>",
            '<Meta x:title="ns" title="plain" />',
            '<Meta {...props} title="spread" />',
            '<Meta title />',
            'import * as S from "./s.stories";\n\n<Wrapper>\n<Meta of={S} />\n</Wrapper>',
            '> quote\n\n<Meta title="after quote" />',
            '- item\n\n<Meta title="after list" />',
            '# Heading <Meta title="inline" />\n\n<Meta title="flow" />',
            'A paragraph <Meta title="inline" />\n\n<Meta title="flow" />',
            '<Other />\n<Meta title="second tag" />',
            '<Meta title="two" /> <Other />',
            '<Meta.Part title="member" />\n\n<Meta title="real" />',
            'import * as A from "./a";\nimport B, * as C from "./c";\n\n<Meta of={C} tags={[`x`]} />',
            'export const x = 1;\n\n<Meta title={`tpl`} />',
            '{/* <Meta title="Old" /> */}\n\n<Meta title="New" />',
            '  <Meta title="indented" />',
            'No meta.\n\nimport * as Z from "./z";\n',
        ];
        for (const page of pages) {
            expect(parseMdx(page), page).toEqual(parseMdxTree(page));
        }
    });

    test('throws on a page that is not valid MDX', () => {
        expect(() => parseMdx('<Meta title="Home">\n\n# Home\n')).toThrow();
        expect(() => parseMdx('import * as from;\n')).toThrow();
    });
});

describe('docs entries of buildIndex', () => {
    test('indexes the MDX pages, with the title of their stories and their related modules', () => {
        const dir = mkdtempSync(join(tmpdir(), 'csf-mdx-'));
        try {
            writeFileSync(
                join(dir, 'button.stories.js'),
                "export default { title: 'Fixture/Button' };\nexport const A = {};\n"
            );
            writeFileSync(
                join(dir, 'button.mdx'),
                "import * as Stories from './button.stories.js';\n\n<Meta of={Stories} />\n"
            );
            writeFileSync(
                join(dir, 'guide.mdx'),
                'import * as Stories from \'./button.stories\';\n\n<Meta title="Guide/Getting started" />\n'
            );
            writeFileSync(join(dir, 'home.mdx'), '<Meta title="Home" />\n');
            expect(buildDocsIndex(dir, ['*.mdx'])).toEqual([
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
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    test('gives a page of stories the tags of their meta, then the ones of its Meta', () => {
        const dir = mkdtempSync(join(tmpdir(), 'csf-mdx-'));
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

    test('reads a page again once it changes, and its stories module too', () => {
        const dir = mkdtempSync(join(tmpdir(), 'csf-mdx-'));
        try {
            writeFileSync(join(dir, 'home.mdx'), '<Meta title="Home" />\n');
            expect(buildDocsIndex(dir, ['*.mdx']).map((entry) => entry.title)).toEqual(['Home']);
            writeFileSync(join(dir, 'home.mdx'), '<Meta title="Welcome" tags={["new"]} />\n');
            const [entry] = buildDocsIndex(dir, ['*.mdx']);
            expect(entry.title).toBe('Welcome');
            expect(entry.tags).toEqual(['new']);
            // The same page, with the title of the stories module it shows, which changes alone.
            writeFileSync(join(dir, 'a.stories.js'), "export default { title: 'A' };\nexport const One = {};\n");
            writeFileSync(join(dir, 'a.mdx'), "import * as Stories from './a.stories.js';\n\n<Meta of={Stories} />\n");
            expect(buildDocsIndex(dir, ['a.mdx'])[0].title).toBe('A');
            writeFileSync(join(dir, 'a.stories.js'), "export default { title: 'B' };\nexport const One = {};\n");
            expect(buildDocsIndex(dir, ['a.mdx'])[0].title).toBe('B');
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    test('throws on a page that is not valid MDX, with its path', () => {
        const dir = mkdtempSync(join(tmpdir(), 'csf-mdx-'));
        try {
            writeFileSync(join(dir, 'broken.mdx'), '<Meta title="Broken">\n');
            expect(() => buildDocsIndex(dir, ['*.mdx'])).toThrow('Unable to parse /broken.mdx');
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    test('indexes the stories of CSF 4 and the page that shows them', () => {
        const dir = mkdtempSync(join(tmpdir(), 'csf-index-'));
        try {
            writeFileSync(
                join(dir, 'button.stories.ts'),
                `import preview from './preview';
const meta = preview.meta({ title: 'Forms/Button', tags: ['stable'] });
export const Primary = meta.story({ tags: ['new'] });
export const Wide = Primary.extend({ tags: ['!new'] });
`
            );
            writeFileSync(
                join(dir, 'button.mdx'),
                "import * as Stories from './button.stories';\n\n<Meta of={Stories} />\n"
            );
            const { entries } = buildIndex(dir, ['*.mdx', '*.stories.ts']);
            expect(entries.map(({ id, type, title, tags }) => ({ id, type, title, tags }))).toEqual([
                { id: 'forms-button--docs', type: 'docs', title: 'Forms/Button', tags: ['stable'] },
                { id: 'forms-button--primary', type: 'story', title: 'Forms/Button', tags: ['stable', 'new'] },
                { id: 'forms-button--wide', type: 'story', title: 'Forms/Button', tags: ['stable'] },
            ]);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    test('skips a module that is CSF 3 and CSF 4 at once, with a warning', () => {
        const dir = mkdtempSync(join(tmpdir(), 'csf-index-'));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
            writeFileSync(
                join(dir, 'mixed.stories.ts'),
                `import preview from './preview';
const meta = preview.meta({ title: 'Mixed' });
export default { title: 'Mixed' };
export const A = meta.story({});
`
            );
            expect(buildIndex(dir, ['*.stories.ts']).entries).toEqual([]);
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('CSF 3 or CSF 4, not both'));
        } finally {
            warn.mockRestore();
            rmSync(dir, { recursive: true, force: true });
        }
    });

    test('skips a page whose stories module has a syntax error, with a warning', () => {
        const dir = mkdtempSync(join(tmpdir(), 'csf-mdx-'));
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
