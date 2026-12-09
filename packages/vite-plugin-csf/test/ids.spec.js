import { describe, expect, test } from 'vitest';
import { sanitize, storyNameFromExport, toId } from '../lib/ids.js';

describe('ids', () => {
    test('generates Storybook compatible ids', () => {
        expect(toId('Interaction/Button', storyNameFromExport('ButtonStory'))).toBe('interaction-button--button-story');
        expect(toId('Forms/Date & Time', 'Date picker')).toBe('forms-date-time--date-picker');
    });

    test('trims the dashes at the start and at the end', () => {
        expect(sanitize('  -Button-  ')).toBe('button');
        expect(sanitize('--')).toBe('');
        expect(sanitize('a -- b')).toBe('a-b');
    });

    test('sanitizes long runs of dashes in linear time', () => {
        const start = performance.now();
        expect(sanitize(`${'-'.repeat(100000)}a${'-'.repeat(100000)}`)).toBe('a');
        expect(sanitize(`a${'-'.repeat(100000)}b`)).toBe('a-b');
        expect(performance.now() - start).toBeLessThan(1000);
    });

    test('splits export names into words', () => {
        expect(storyNameFromExport('ButtonWithIconStory')).toBe('Button With Icon Story');
        expect(storyNameFromExport('RTLStory')).toBe('RTL Story');
        expect(storyNameFromExport('story_one')).toBe('Story one');
    });
});
