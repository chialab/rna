import { describe, expect, it } from 'vitest';
import { searchMarkdown } from '../lib/search.js';

describe('the markdown of a docs page to search', () => {
    const site =
        '# Button\n\n## Usage\n\n::: code-group\n\n```sh [npm]\nnpm install button\n```\n\n:::\n\n<ArgTypes of="x-button" />\n';
    const plain = [
        '# Button',
        '',
        '## Usage',
        '',
        '#### npm',
        '',
        '```sh',
        'npm install button',
        '# not a heading',
        '```',
        '',
        '### Element: `<x-button>`',
        '',
        '#### Properties',
        '',
        '- `variant`: the variant of the button.',
        '',
    ].join('\n');

    it('keeps the headings of the page and the content of its blocks', () => {
        const markdown = searchMarkdown(plain, site);
        expect(markdown).toContain('# Button\n');
        expect(markdown).toContain('## Usage\n');
        expect(markdown).toContain('- `variant`: the variant of the button.');
    });

    it('turns the headings that the page does not have into text of the section before them', () => {
        const markdown = searchMarkdown(plain, site);
        expect(markdown).toContain('**npm**');
        expect(markdown).toContain('**Element: `<x-button>`**');
        expect(markdown).toContain('**Properties**');
        expect(markdown).not.toMatch(/^#{1,6} (npm|Properties)/m);
    });

    it('leaves the code blocks as they are', () => {
        expect(searchMarkdown(plain, site)).toContain('```sh\nnpm install button\n# not a heading\n```');
    });
});
