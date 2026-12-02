import { describe, expect, test } from 'vitest';
import * as root from '../lib/index.js';
import { defineMain } from '../lib/node/index.js';

describe('entrypoints', () => {
    test('the root entrypoint exports definePreview and contains no Node.js code', () => {
        expect(typeof root.definePreview).toBe('function');
        expect(root).not.toHaveProperty('customElementsManifestPlugin');
        expect(root).not.toHaveProperty('defineMain');
    });

    test('the node entrypoint exports defineMain', () => {
        const config = { stories: [], framework: '@chialab/storybook-dna-vite' };
        expect(defineMain(config)).toBe(config);
    });
});
