import { afterEach, describe, expect, test, vi } from 'vitest';
import {
    getCustomElementDeclaration,
    getCustomElementsManifest,
    setCustomElementsManifest,
} from '../lib/framework-api.js';
import { manifest } from './fixtures.js';

const warn = vi.hoisted(() => vi.fn());
vi.mock('storybook/internal/client-logger', () => ({ logger: { warn, error: vi.fn() } }));

afterEach(() => {
    warn.mockClear();
    delete (/** @type {any} */ (globalThis).__STORYBOOK_CUSTOM_ELEMENTS_MANIFEST__);
});

describe('custom elements manifest', () => {
    test('is undefined until set', () => {
        expect(getCustomElementsManifest()).toBeUndefined();
    });

    test('is stored globally', () => {
        setCustomElementsManifest(manifest);
        expect(getCustomElementsManifest()).toBe(manifest);
        expect(/** @type {any} */ (globalThis).__STORYBOOK_CUSTOM_ELEMENTS_MANIFEST__).toBe(manifest);
    });
});

describe('getCustomElementDeclaration', () => {
    test('finds the declaration by tag name', () => {
        expect(getCustomElementDeclaration('my-button', manifest)?.name).toBe('MyButton');
    });

    test('returns null and warns when the tag is not in the manifest', () => {
        expect(getCustomElementDeclaration('unknown-element', manifest)).toBeNull();
        expect(warn).toHaveBeenCalledWith('Component not found in custom-elements.json: unknown-element');
    });

    test('returns null for an empty tag name or manifest', () => {
        expect(getCustomElementDeclaration('', manifest)).toBeNull();
        expect(getCustomElementDeclaration('my-button', /** @type {any} */ (undefined))).toBeNull();
    });

    test('throws for a non-string component', () => {
        expect(() => getCustomElementDeclaration(/** @type {any} */ ({}), manifest)).toThrow(
            'Provided component needs to be a string'
        );
    });

    test('throws for an invalid manifest', () => {
        expect(() => getCustomElementDeclaration('my-button', /** @type {any} */ ({}))).toThrow(
            'You need to setup valid meta data'
        );
    });
});
