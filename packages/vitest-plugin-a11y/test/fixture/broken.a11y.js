import { describe, expect } from 'vitest';
import { criterion } from '../../lib/client.js';

// The runs that `criterion.fails` breaks.
describe('Broken', () => {
    criterion.fails('Met', { wcag: [], reason: 'it is met' }, () => {
        expect(true).toBe(true);
    });

    criterion.fails('Wrong test', { wcag: [], reason: 'the test is wrong' }, () => {
        throw new TypeError('wrong');
    });
});
