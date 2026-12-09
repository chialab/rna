import { describe, expect, it } from 'vitest';
import { linkTarget } from '../src/core/links.ts';

const page = 'https://example.com/workbench/docs/docs.html?id=forms-button--docs';

describe('linkTarget', () => {
    it('opens the external links in a new tab', () => {
        expect(linkTarget('https://github.com/chialab/rna', page)).toBe('_blank');
        expect(linkTarget('http://example.com:8080/', page)).toBe('_blank');
    });

    it('opens the pages of the workbench in the whole window', () => {
        expect(linkTarget('/forms/button/', page)).toBe('_top');
        expect(linkTarget('../../interaction/dialog/', page)).toBe('_top');
        expect(linkTarget('https://example.com/llms.txt', page)).toBe('_top');
    });

    it('keeps the anchors of the page in the page', () => {
        expect(linkTarget('#usage', page)).toBeNull();
        expect(linkTarget(`${page}#usage`, page)).toBeNull();
    });

    it('keeps the other schemes as they are', () => {
        expect(linkTarget('mailto:dev@example.com', page)).toBeNull();
        expect(linkTarget('tel:+390000000', page)).toBeNull();
    });
});
