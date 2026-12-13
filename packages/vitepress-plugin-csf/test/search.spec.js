import { fileURLToPath } from 'node:url';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { describe, expect, it } from 'vitest';
import { resolveOptions } from '../lib/options.js';
import { indexPages, plainCode, searchMarkdown, searchRender, sourceMarkdown } from '../lib/search.js';

describe('the markdown of a docs page to search', () => {
    const page = [
        '# Button',
        '',
        '## Usage',
        '',
        '<Story of="button--primary" />',
        '',
        '<llm-only>',
        '',
        '#### Primary',
        '',
        '```tsx',
        '<button>Save</button>',
        '# not a heading',
        '```',
        '',
        '</llm-only>',
        '',
    ].join('\n');

    it('keeps the headings of the page and the content for the machines', () => {
        const markdown = searchMarkdown(page);
        expect(markdown).toContain('# Button\n');
        expect(markdown).toContain('## Usage\n');
        expect(markdown).toContain('<button>Save</button>');
        expect(markdown).not.toContain('llm-only');
    });

    it('turns the headings of the content for the machines into text of the section before them', () => {
        const markdown = searchMarkdown(page);
        expect(markdown).toContain('**Primary**');
        expect(markdown).not.toMatch(/^#### Primary/m);
        expect(markdown).toContain('```tsx\n<button>Save</button>\n# not a heading\n```');
    });
});

describe('the markdown of a docs page to search in the dev server', () => {
    it('is the MDX source without its imports, exports, blocks and comments', () => {
        const source = [
            "import { Meta, Canvas } from '@storybook/blocks';",
            "import * as Stories from './button.stories';",
            '',
            '<Meta of={Stories} />',
            '',
            '# Button',
            '',
            '{/* A comment */}',
            '',
            '## Usage',
            '',
            'The <strong>button</strong> of the forms.',
            '',
            '<Canvas of={Stories.Primary} />',
            '',
            '<Story of={Stories.Danger}>',
            '</Story>',
            '',
            'export const meta = 1;',
        ].join('\n');
        const markdown = sourceMarkdown(source);
        expect(markdown).toContain('# Button');
        expect(markdown).toContain('## Usage');
        expect(markdown).toContain('The <strong>button</strong> of the forms.');
        expect(markdown).not.toMatch(/import|export|Canvas|Meta|Story|comment/);
    });
});

describe('the code blocks of a page to search', () => {
    it('are HTML blocks of plain text, escaped', () => {
        const markdown = plainCode(
            ['# Title', '', '```tsx', '<button>Save & go</button>', '', '```', 'After.'].join('\n')
        );
        expect(markdown).toBe(
            ['# Title', '', '<pre>&lt;button&gt;Save &amp; go&lt;/button&gt;\n</pre>', 'After.'].join('\n')
        );
    });

    it('keep the fences of other marks, and the indent of the block', () => {
        const markdown = plainCode(['- item', '', '  ````md', '  ```js', '  a', '  ```', '  ````'].join('\n'));
        expect(markdown).toBe(['- item', '', '  <pre>  ```js\n  a\n  ```</pre>'].join('\n'));
    });

    it('end at the end of the document when they are not closed', () => {
        expect(plainCode('```\na')).toBe('<pre>a</pre>');
    });
});

describe('the render of the pages for the search', () => {
    it('renders the page of a story once in a build, for the client and the server', async () => {
        const nodeEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';
        try {
            const root = fileURLToPath(new URL('./fixture', import.meta.url));
            const render = searchRender(
                resolveOptions({ plugins: [csfPlugin({ root, stories: ['button.stories.js'] })] })
            );
            let renders = 0;
            const md = /** @type {any} */ ({
                renderAsync: async () => {
                    renders++;
                    return '<h2>Stories</h2>';
                },
            });
            const env = () => ({ relativePath: 'components/fixture/button/danger.md' });
            const first = await render('', env(), md);
            const second = await render('', env(), md);
            expect(second).toBe(first);
            expect(renders).toBe(1);
            await render('', { relativePath: 'index.md' }, md);
            await render('', { relativePath: 'index.md' }, md);
            expect(renders).toBe(3);
        } finally {
            process.env.NODE_ENV = nodeEnv;
        }
    });
});

describe('the local search of a site', () => {
    const root = fileURLToPath(new URL('./fixture', import.meta.url));
    const options = () => resolveOptions({ plugins: [csfPlugin({ root, stories: ['button.stories.js'] })] });
    /** @param {Record<string, unknown>} [search] */
    const siteConfig = (search) => /** @type {any} */ ({ site: { themeConfig: { search } } });
    const md = /** @type {any} */ ({ renderAsync: async (/** @type {string} */ src) => src });

    it('renders the pages of the route, also without options of the search', async () => {
        const config = siteConfig({ provider: 'local' });
        indexPages(options(), config);
        const render = config.site.themeConfig.search.options._render;
        expect(await render('', { relativePath: 'components/fixture/button/danger.md' }, md)).toContain('Danger');
    });

    it('renders the other pages with the render of the site', async () => {
        const config = siteConfig({ provider: 'local', options: { _render: () => 'Other' } });
        indexPages(options(), config);
        expect(await config.site.themeConfig.search.options._render('', { relativePath: 'index.md' }, md)).toBe(
            'Other'
        );
    });

    it('gives its render to the search once', () => {
        const config = siteConfig({ provider: 'local' });
        indexPages(options(), config);
        const render = config.site.themeConfig.search.options._render;
        indexPages(options(), config);
        expect(config.site.themeConfig.search.options._render).toBe(render);
    });

    it('leaves the other searches alone', () => {
        const config = siteConfig({ provider: 'algolia', options: {} });
        indexPages(options(), config);
        expect(config.site.themeConfig.search.options).toEqual({});
        indexPages(options());
    });
});
