import type { CustomElementDeclaration, Package } from 'custom-elements-manifest';
import { describe, expect, test } from 'vitest';
import { buildArgTypesIndex, extractArgTypes, inferControl } from '../src/cem.ts';

describe('inferControl', () => {
    test.each([
        ['boolean', { type: 'boolean' }],
        ['boolean | undefined', { type: 'boolean' }],
        ['string', { type: 'text' }],
        ['string | undefined', { type: 'text' }],
        ['number | null', { type: 'number' }],
    ])('%s', (text, control) => {
        expect(inferControl(text).control).toEqual(control);
    });

    test('literal unions become options', () => {
        expect(inferControl("'left' | 'right'")).toMatchObject({
            control: { type: 'select' },
            options: ['left', 'right'],
        });
        expect(inferControl('1 | 2 | undefined')).toMatchObject({ control: { type: 'select' }, options: [1, 2] });
    });

    test.each(['HTMLElement | null', 'ButtonVariant', '() => void', 'string[]', '', undefined])(
        'no control for %s',
        (text) => {
            expect(inferControl(text).control).toBe(false);
        }
    );
});

describe('extractArgTypes', () => {
    const declaration = {
        kind: 'class',
        name: 'Foo',
        tagName: 'dna-foo',
        members: [
            { kind: 'field', name: 'open', type: { text: 'boolean' }, default: 'false', description: 'Open it.' },
            { kind: 'field', name: 'align', type: { text: "'start' | 'end'" } },
            { kind: 'field', name: 'size', type: { text: 'number' }, privacy: 'protected' },
            { kind: 'field', name: 'element', type: { text: 'string' }, readonly: true },
            { kind: 'field', name: 'active', type: { text: 'boolean' }, attribute: ':active' },
            { kind: 'field', name: '_secret', type: { text: 'string' } },
            { kind: 'field', name: 'shared', type: { text: 'string' }, static: true },
            { kind: 'method', name: 'show' },
        ],
    } as unknown as CustomElementDeclaration;

    test('keeps the public writable properties that can be controlled', () => {
        const argTypes = extractArgTypes(declaration);
        expect(Object.keys(argTypes)).toEqual(['open', 'align']);
        expect(argTypes.open).toMatchObject({
            description: 'Open it.',
            control: { type: 'boolean' },
            table: { category: 'properties', defaultValue: { summary: 'false' } },
        });
        expect(argTypes.align).toMatchObject({ options: ['start', 'end'] });
    });
});

describe('buildArgTypesIndex', () => {
    const manifest = {
        schemaVersion: '1.0.0',
        modules: [
            {
                kind: 'javascript-module',
                path: 'a.ts',
                declarations: [
                    {
                        kind: 'class',
                        name: 'Input',
                        tagName: 'dna-input',
                        members: [
                            { kind: 'field', name: 'value', type: { text: 'string' } },
                            { kind: 'field', name: 'checked', type: { text: 'boolean' } },
                        ],
                    },
                    {
                        kind: 'class',
                        name: 'TextField',
                        tagName: 'dna-text-field',
                        superclass: { name: 'Input' },
                        members: [{ kind: 'field', name: 'value', type: { text: 'string' } }],
                    },
                    {
                        kind: 'class',
                        name: 'Fancy',
                        tagName: 'dna-fancy',
                        superclass: { name: 'TextField' },
                        members: [{ kind: 'field', name: 'value', type: { text: 'string' } }],
                    },
                    {
                        kind: 'class',
                        name: 'Button',
                        tagName: 'dna-button',
                        members: [{ kind: 'field', name: 'value', type: { text: 'string' } }],
                    },
                ],
            },
        ],
    } as unknown as Package;

    test('indexes the argTypes of every custom element by tag name', () => {
        const index = buildArgTypesIndex(manifest);
        expect(Object.keys(index)).toEqual(['dna-input', 'dna-text-field', 'dna-fancy', 'dna-button']);
        expect(index['dna-input']?.checked).toMatchObject({ control: { type: 'boolean' } });
        expect(index['dna-text-field']?.checked).toBeUndefined();
    });
});
