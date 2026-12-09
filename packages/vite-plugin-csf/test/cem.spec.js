import { describe, expect, test } from 'vitest';
import { buildArgTypesIndex, extractArgTypes, inferControl, splitUnion } from '../lib/cem.js';

// biome-ignore lint/suspicious/noTemplateCurlyInString: a template literal type of TypeScript.
const PIXELS = '`${number}px`';
// biome-ignore lint/suspicious/noTemplateCurlyInString: a template literal type of TypeScript.
const NESTED = "`${'h' | 'i'}px`";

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

    test('literals with quotes, escapes and bars inside', () => {
        expect(inferControl(`'a|b' | "c" | 'it\\'s' | \`d\``)).toMatchObject({
            control: { type: 'select' },
            options: ['a|b', 'c', "it's", 'd'],
        });
    });

    test('a template literal type with placeholders is a string, not an option', () => {
        expect(inferControl(`'auto' | ${PIXELS}`)).toEqual({ control: { type: 'text' }, type: 'string' });
        expect(inferControl(`${PIXELS} | undefined`)).toEqual({ control: { type: 'text' }, type: 'string' });
    });

    test('literals with their base type are a free value', () => {
        expect(inferControl("'a' | 'b' | string")).toEqual({ control: { type: 'text' }, type: 'string' });
        expect(inferControl('1 | 2 | number')).toEqual({ control: { type: 'number' }, type: 'number' });
    });

    test.each([
        'HTMLElement | null',
        "'a' | number",
        "(() => void) | 'a'",
        'ButtonVariant',
        '() => void',
        'string[]',
        '',
        undefined,
    ])('no control for %s', (text) => {
        expect(inferControl(text).control).toBe(false);
    });
});

describe('splitUnion', () => {
    test('splits at the top level only', () => {
        expect(splitUnion(`| 'a|b' | (() => void) | Array<'c' | 'd'> | { e: 'f' | 'g' } | ${NESTED}`)).toEqual([
            "'a|b'",
            '() => void',
            "Array<'c' | 'd'>",
            "{ e: 'f' | 'g' }",
            NESTED,
        ]);
        expect(splitUnion("('a' | 'b') | null")).toEqual(["'a'", "'b'", 'null']);
        expect(splitUnion('(a: string) => (b: number)')).toEqual(['(a: string) => (b: number)']);
    });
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
    };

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
    };

    test('indexes the argTypes of every custom element by tag name', () => {
        const index = buildArgTypesIndex(manifest);
        expect(Object.keys(index)).toEqual(['dna-input', 'dna-text-field', 'dna-fancy', 'dna-button']);
        expect(index['dna-input']?.checked).toMatchObject({ control: { type: 'boolean' } });
        expect(index['dna-text-field']?.checked).toBeUndefined();
    });
});
