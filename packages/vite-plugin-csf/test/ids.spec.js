import { describe, expect, test } from 'vitest';
import { storyNameFromExport, toId } from '../lib/ids.js';

describe('ids', () => {
    test('generates Storybook compatible ids', () => {
        expect(toId('Interaction/Button', storyNameFromExport('ButtonStory'))).toBe('interaction-button--button-story');
        expect(toId('Forms/Date & Time', 'Date picker')).toBe('forms-date-time--date-picker');
    });

    test('splits export names into words', () => {
        expect(storyNameFromExport('ButtonWithIconStory')).toBe('Button With Icon Story');
        expect(storyNameFromExport('RTLStory')).toBe('RTL Story');
        expect(storyNameFromExport('story_one')).toBe('Story one');
    });
});
