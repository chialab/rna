import { describe, expect, it } from 'vitest';
import { referenceMarkdown } from '../../lib/markdown/reference.js';

/** @type {import('../../lib/reference.js').ElementReference} */
const component = {
    tag: 'dna-ajax',
    description: 'An ajax view.',
    sections: [
        {
            id: 'properties',
            title: 'Properties',
            items: [
                { name: 'base', type: 'string', attribute: 'base', description: 'The base url.' },
                { name: 'maxRetries', type: 'number', attribute: 'max-retries' },
            ],
        },
        {
            id: 'states',
            title: 'States',
            items: [
                {
                    name: 'loading',
                    type: 'boolean',
                    default: 'false',
                    attribute: ':loading',
                    description: 'The loading state.',
                },
                { name: 'busy', attribute: 'busy', deprecated: 'Use loading.' },
            ],
        },
        {
            id: 'methods',
            title: 'Methods',
            items: [{ name: 'navigate', type: '(url: string): void' }],
        },
    ],
};

describe('the markdown of the API of an element', () => {
    const markdown = referenceMarkdown(component);

    it('writes the heading and the description with one blank line between them', () => {
        expect(markdown.startsWith('\n\n### Element: `<dna-ajax>`\n\nAn ajax view.\n\n#### Properties\n')).toBe(true);
    });

    it('names the attribute of a state in square brackets, after its name, when it is not its name', () => {
        expect(markdown).toContain(
            '#### States\n\n- **loading** `[:loading]` `boolean` (default: `false`) — The loading state.\n- **busy** (deprecated: Use loading.)\n'
        );
    });

    it('writes the attribute of a property only when it is not its name, and the methods with their signature', () => {
        expect(markdown).toContain('- **base** `string` — The base url.\n');
        expect(markdown).toContain('- **maxRetries** `[max-retries]` `number`\n');
        expect(markdown).toContain('- **navigate`(url: string): void`**');
    });
});
