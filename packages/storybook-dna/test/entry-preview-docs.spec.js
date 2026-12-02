import { afterEach, describe, expect, test, vi } from 'vitest';

afterEach(() => {
    delete (/** @type {any} */ (globalThis).FEATURES);
    vi.resetModules();
});

describe('entry-preview-docs', () => {
    test('generates the source snippets in the preview when the docgen server is off', async () => {
        const { decorators, parameters } = await import('../lib/entry-preview-docs.js');

        expect(decorators).toHaveLength(1);
        expect(parameters.docs.source).toEqual({ type: 'dynamic', language: 'html' });
    });

    test('registers the printer of the live snippets', async () => {
        const { getPrintHole } = await import('storybook/internal/docs-tools/snippets');
        const { printHole } = await import('../lib/docs/print-hole.js');
        await import('../lib/entry-preview-docs.js');

        expect(getPrintHole()).toBe(printHole);
    });

    test('leaves the source snippets to the docgen server when it is on', async () => {
        /** @type {any} */ (globalThis).FEATURES = { docgenServer: true };
        const { decorators } = await import('../lib/entry-preview-docs.js');

        expect(decorators).toHaveLength(0);
    });
});

describe('entry-preview-argtypes', () => {
    test('enhances the argTypes and does not extract them in the preview', async () => {
        const entry = /** @type {Record<string, unknown>} */ (await import('../lib/entry-preview-argtypes.js'));

        expect(entry.argTypesEnhancers).toHaveLength(1);
        expect(entry.parameters).toBeUndefined();
    });
});

describe('index', () => {
    test('exports the CSF Factories preview and no runtime manifest API', async () => {
        const index = await import('../lib/index.js');

        expect(typeof index.__definePreview).toBe('function');
        expect(index).not.toHaveProperty('definePreview');
        expect(index).not.toHaveProperty('getCustomElementsManifest');
        expect(index).not.toHaveProperty('setCustomElementsManifest');
    });
});
