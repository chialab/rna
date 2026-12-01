import { afterEach, describe, expect, test, vi } from 'vitest';
import { registerCustomElementsManifest } from '../lib/custom-elements-manifest.js';
import {
    extractArgTypes,
    extractArgTypesFromElements,
    extractComponentDescription,
} from '../lib/docs/custom-elements.js';
import { manifest } from './fixtures.js';

vi.mock('storybook/internal/client-logger', () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));

afterEach(() => {
    delete (/** @type {any} */ (globalThis).__STORYBOOK_CUSTOM_ELEMENTS_MANIFEST__);
});

describe('extractArgTypesFromElements', () => {
    const argTypes = /** @type {Record<string, any>} */ (extractArgTypesFromElements('my-button', manifest));

    test('returns null for unknown tags', () => {
        expect(extractArgTypesFromElements('unknown-element', manifest)).toBeNull();
    });

    test('maps public properties, with defaults and descriptions', () => {
        expect(argTypes.label).toMatchObject({
            name: 'label',
            description: 'The label.',
            required: false,
            type: { name: 'string', summary: 'string' },
            defaultValue: { summary: 'Click' },
            table: { category: 'properties', defaultValue: { summary: 'Click' } },
        });
        expect(argTypes.size.table.category).toBe('properties');
        expect(argTypes.size.required).toBe(true);
    });

    test('maps protected fields as states and skips private ones', () => {
        expect(argTypes['states/internal'].table.category).toBe('states');
        expect(argTypes.hidden).toBeUndefined();
        expect(argTypes['states/hidden']).toBeUndefined();
    });

    test('maps attributes, events, slots, css properties and css parts', () => {
        expect(argTypes['attributes/label']).toMatchObject({
            description: '🔗 **label**',
            table: { category: 'attributes' },
            control: false,
        });
        expect(argTypes['events/press'].table.category).toBe('events');
        expect(argTypes['slots/-'].table.category).toBe('slots');
        expect(argTypes['css custom properties/--my-button-color'].table.category).toBe('css custom properties');
        expect(argTypes['css shadow parts/base'].table.category).toBe('css shadow parts');
    });

    test('maps methods with their signature, static members and DNA extras', () => {
        expect(argTypes['methods/focus'].type.summary).toBe('(options: FocusOptions) => void');
        expect(argTypes['static properties/registry'].table.category).toBe('static properties');
        expect(argTypes['static methods/create'].table.category).toBe('static methods');
        expect(argTypes['locale/press']).toMatchObject({ description: 'Press label.', control: false });
        expect(argTypes['icons/check']).toMatchObject({ description: 'Check icon.', control: false });
    });

    test('does not disable the control of properties', () => {
        expect(argTypes.label.control).toBeUndefined();
    });
});

describe('extractArgTypes', () => {
    test('returns null without a manifest', () => {
        expect(extractArgTypes('my-button')).toBeNull();
    });

    test('reads the manifest from the global', () => {
        registerCustomElementsManifest(manifest);
        expect(extractArgTypes('my-button')).toHaveProperty('label');
    });
});

describe('extractComponentDescription', () => {
    test('returns null without a manifest or declaration', () => {
        expect(extractComponentDescription('my-button')).toBeNull();
        registerCustomElementsManifest(manifest);
        expect(extractComponentDescription('unknown-element')).toBeNull();
    });

    test('returns the description of the element', () => {
        registerCustomElementsManifest(manifest);
        expect(extractComponentDescription('my-button')).toBe('A button.');
    });
});
