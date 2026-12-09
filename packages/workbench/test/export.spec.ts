import { describe, expect, test } from 'vitest';
import { describePage } from '../src/export.ts';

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
