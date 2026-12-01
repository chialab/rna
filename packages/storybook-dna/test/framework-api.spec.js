import { afterEach, describe, expect, test, vi } from 'vitest';
import { registerCustomElementsManifest } from '../lib/custom-elements-manifest.js';
import * as api from '../lib/framework-api.js';
import { getCustomElementDeclaration, getCustomElementsManifest } from '../lib/framework-api.js';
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

    test('is not set from the public API', () => {
        expect('setCustomElementsManifest' in api).toBe(false);
        expect('setCustomElements' in api).toBe(false);
        expect('registerCustomElementsManifest' in api).toBe(false);
    });

    test('is stored globally', () => {
        registerCustomElementsManifest(manifest);
        expect(getCustomElementsManifest()).toBe(manifest);
        expect(/** @type {any} */ (globalThis).__STORYBOOK_CUSTOM_ELEMENTS_MANIFEST__).toBe(manifest);
    });

    test('merges the registered manifests by module path', () => {
        registerCustomElementsManifest(manifest);
        registerCustomElementsManifest({
            schemaVersion: '1.0.0',
            modules: [{ kind: 'javascript-module', path: 'src/other.js', declarations: [] }],
        });
        registerCustomElementsManifest(manifest);

        expect(getCustomElementsManifest()?.modules.map((mod) => mod.path)).toEqual([
            'src/other.js',
            'src/my-button.js',
        ]);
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
            'Invalid Custom Elements Manifest'
        );
    });
});
