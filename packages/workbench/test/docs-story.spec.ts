import { describe, expect, it } from 'vitest';
import { docsAutoplay, docsHeight, docsInline } from '../src/core/docs-story.ts';

describe('docsHeight', () => {
    it('reads iframeHeight or height from the docs story parameters', () => {
        expect(docsHeight({ docs: { story: { iframeHeight: '640px' } } })).toBe('640px');
        expect(docsHeight({ docs: { story: { height: 320 } } })).toBe('320px');
        expect(docsHeight({ docs: { story: { iframeHeight: '30rem', height: 100 } } })).toBe('30rem');
    });

    it('is undefined when the story declares none', () => {
        expect(docsHeight(undefined)).toBeUndefined();
        expect(docsHeight({})).toBeUndefined();
        expect(docsHeight({ docs: { story: { iframeHeight: ' ' } } })).toBeUndefined();
        expect(docsHeight({ docs: { story: { height: 0 } } })).toBeUndefined();
    });
});

describe('docsInline', () => {
    it('renders the stories in the page, unless they ask for a frame', () => {
        expect(docsInline(undefined)).toBe(true);
        expect(docsInline({ docs: { story: { inline: true } } })).toBe(true);
        expect(docsInline({ docs: { story: { inline: false } } })).toBe(false);
    });
});

describe('docsAutoplay', () => {
    it('runs the play function only for the stories that ask for it', () => {
        expect(docsAutoplay(undefined)).toBe(false);
        expect(docsAutoplay({ docs: { story: {} } })).toBe(false);
        expect(docsAutoplay({ docs: { story: { autoplay: 'true' } } })).toBe(false);
        expect(docsAutoplay({ docs: { story: { autoplay: true } } })).toBe(true);
    });
});
