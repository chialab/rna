import { describe, expect, test } from 'vitest';

describe('math', () => {
    test('adds', () => {
        expect(1 + 1).toBe(2);
    });

    test('fails', () => {
        expect(1 + 1).toBe(3);
    });

    test.skip('skips', () => {});
});
