import { describe, expect, it } from 'vitest';
import { searchMarkdown, sourceMarkdown } from '../lib/search.js';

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
