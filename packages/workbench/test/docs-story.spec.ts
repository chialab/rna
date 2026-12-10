import { describe, expect, it } from 'vitest';
import { docsStory } from '../src/core/docs-story.ts';

describe('docsStory', () => {
    it('reads iframeHeight or height from the docs story parameters', () => {
        expect(docsStory({ docs: { story: { iframeHeight: '640px' } } }).height).toBe('640px');
        expect(docsStory({ docs: { story: { height: 320 } } }).height).toBe('320px');
        expect(docsStory({ docs: { story: { iframeHeight: '30rem', height: 100 } } }).height).toBe('30rem');
    });

    it('has no height when the story declares none', () => {
        expect(docsStory(undefined).height).toBeUndefined();
        expect(docsStory({}).height).toBeUndefined();
        expect(docsStory({ docs: { story: { iframeHeight: ' ' } } }).height).toBeUndefined();
        expect(docsStory({ docs: { story: { height: 0 } } }).height).toBeUndefined();
    });

    it('renders the stories in the page, unless they ask for a frame', () => {
        expect(docsStory(undefined).inline).toBe(true);
        expect(docsStory({ docs: { story: { inline: true } } }).inline).toBe(true);
        expect(docsStory({ docs: { story: { inline: false } } }).inline).toBe(false);
    });

    it('runs the play function only for the stories that ask for it', () => {
        expect(docsStory(undefined).autoplay).toBe(false);
        expect(docsStory({ docs: { story: {} } }).autoplay).toBe(false);
        expect(docsStory({ docs: { story: { autoplay: 'true' } } }).autoplay).toBe(false);
        expect(docsStory({ docs: { story: { autoplay: true } } }).autoplay).toBe(true);
    });
});
