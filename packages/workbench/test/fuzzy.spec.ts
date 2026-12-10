import { describe, expect, test } from 'vitest';
import { fuzzyMatch, highlightParts } from '../src/core/fuzzy.ts';

describe('fuzzyMatch', () => {
    test('matches subsequences, case-insensitively', () => {
        expect(fuzzyMatch('btn', 'Interaction/Button')).not.toBeNull();
        expect(fuzzyMatch('DDN', 'Dropdown')).not.toBeNull();
        expect(fuzzyMatch('xyz', 'Button')).toBeNull();
        expect(fuzzyMatch('nb', 'Button')).toBeNull();
        // Scattered inside a long word: noise.
        expect(fuzzyMatch('icon', 'Interaction')).toBeNull();
        expect(fuzzyMatch('dd', 'Drag Drop')).not.toBeNull();
    });

    test('every token must match', () => {
        expect(fuzzyMatch('button icon', 'Interaction/Button Button with icon')).not.toBeNull();
        expect(fuzzyMatch('button zzz', 'Interaction/Button')).toBeNull();
    });

    test('an empty query matches everything', () => {
        expect(fuzzyMatch('  ', 'Button')).toEqual({ score: 0, indices: [] });
    });

    test('ranks prefixes and contiguous matches first', () => {
        const score = (text: string) => fuzzyMatch('but', text)?.score ?? 0;
        expect(score('Button')).toBeGreaterThan(score('Clipboard Button'));
        expect(score('Clipboard Button')).toBeGreaterThan(score('Brand uploads titles'));
    });

    test('prefers word starts', () => {
        const score = (text: string) => fuzzyMatch('dd', text)?.score ?? 0;
        expect(score('Drag Drop')).toBeGreaterThan(score('Hidden'));
    });
});

describe('highlightParts', () => {
    test('marks the matched characters', () => {
        expect(highlightParts('btn', 'Button')).toEqual([
            { text: 'B', match: true },
            { text: 'u', match: false },
            { text: 't', match: true },
            { text: 'to', match: false },
            { text: 'n', match: true },
        ]);
    });

    test('returns the text as is without a query or a match', () => {
        expect(highlightParts('', 'Button')).toEqual([{ text: 'Button', match: false }]);
        expect(highlightParts('zzz', 'Button')).toEqual([{ text: 'Button', match: false }]);
    });

    test('highlights every token on its own: a label can match only some of them', () => {
        expect(highlightParts('button primary', 'Primary')).toEqual([{ text: 'Primary', match: true }]);
        expect(highlightParts('button primary', 'Button')).toEqual([{ text: 'Button', match: true }]);
        expect(highlightParts('icon button', 'Button with icon')).toEqual([
            { text: 'Button', match: true },
            { text: ' with ', match: false },
            { text: 'icon', match: true },
        ]);
    });
});
