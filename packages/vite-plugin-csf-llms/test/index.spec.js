import { describe, expect, test } from 'vitest';
import { describePage, llmsFiles } from '../lib/index.js';

/**
 * @param {string} id
 * @param {string} title
 * @param {string} markdown
 */
const page = (id, title, markdown) => {
    const [section, ...rest] = title.split('/');
    return {
        entry: { id, title, name: 'Docs', type: /** @type {const} */ ('docs'), importPath: `./${id}.mdx`, tags: [] },
        section,
        label: rest.join(' / '),
        description: describePage(markdown),
        markdown,
    };
};

describe('describePage', () => {
    test('uses the first bold line', () => {
        expect(describePage('# Button\n\n**A button component.**\n\nMore text.')).toBe('A button component.');
    });

    test('falls back to the first paragraph, without links, skipping headings and code', () => {
        expect(describePage('# Title\n\n```tsx\n<a />\n```\n\nSee [the docs](./a.md)\nfor more.')).toBe(
            'See the docs for more.'
        );
    });

    test('is empty when there is nothing to say', () => {
        expect(describePage('# Title')).toBe('');
    });
});

describe('llmsFiles', () => {
    const pages = [
        page('forms-button--docs', 'Forms/Button', '# Button\n\n**A button.**'),
        page('forms-input--docs', 'Forms/Input', '# Input'),
        page('colors--docs', 'Foundations/Colors', '# Colors\n\nThe colors.'),
    ];
    const url = (/** @type {string} */ path) => `https://example.com/${path}`;

    test('writes a markdown file for every page', () => {
        const files = llmsFiles(pages, { title: 'Site' }, url);
        expect(files.get('docs/forms-button--docs.md')).toBe('# Button\n\n**A button.**\n');
    });

    test('lists the pages in llms.txt, by section, with their description', () => {
        const llms = llmsFiles(pages, { title: 'Site', summary: 'The site.' }, url).get('llms.txt');
        expect(llms).toContain('# Site\n\n> The site.\n');
        expect(llms).toContain(
            '## Forms\n\n- [Button](https://example.com/docs/forms-button--docs.md): A button.\n- [Input](https://example.com/docs/forms-input--docs.md)'
        );
    });

    test('writes every page in llms-full.txt', () => {
        const full = llmsFiles(pages, { title: 'Site' }, url).get('llms-full.txt');
        expect(full).toContain('<!-- Forms/Button · https://example.com/docs/forms-button--docs.md -->\n\n# Button');
    });
});
