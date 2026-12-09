import { describe, expect, test } from 'vitest';
import { changedGlobals, defaultGlobals, normalizeGlobals } from '../lib/globals.js';

const types = [
    {
        id: 'theme',
        label: 'Theme',
        default: 'light',
        options: [
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
        ],
    },
    {
        id: 'direction',
        label: 'Direction',
        default: 'ltr',
        options: [
            { value: 'ltr', label: 'LTR' },
            { value: 'rtl', label: 'RTL' },
        ],
    },
];

describe('globals', () => {
    test('defaults', () => {
        expect(defaultGlobals(types)).toEqual({ theme: 'light', direction: 'ltr' });
    });

    test('normalize drops unknown globals and values', () => {
        expect(normalizeGlobals(types, { theme: 'dark', direction: 'up', other: 'x' })).toEqual({
            theme: 'dark',
            direction: 'ltr',
        });
        expect(normalizeGlobals(types, null)).toEqual({ theme: 'light', direction: 'ltr' });
    });

    test('changed keeps what differs from the defaults', () => {
        expect(changedGlobals(types, { theme: 'dark', direction: 'ltr' })).toEqual({ theme: 'dark' });
    });
});
