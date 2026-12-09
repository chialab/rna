import { describe, expect, it } from 'vitest';
import { resolveScheme } from '../src/core/scheme.ts';

describe('scheme', () => {
    it('resolves auto from the system and keeps explicit values', () => {
        expect(resolveScheme('auto', true)).toBe('dark');
        expect(resolveScheme('auto', false)).toBe('light');
        expect(resolveScheme('light', true)).toBe('light');
        expect(resolveScheme('dark', false)).toBe('dark');
        expect(resolveScheme(undefined, true)).toBe('dark');
    });
});
