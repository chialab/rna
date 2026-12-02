import { UnprintableArgError } from 'storybook/internal/docs-tools/snippets';
import { describe, expect, test } from 'vitest';
import { printAttribute, printHole } from '../lib/docs/print-hole.js';

describe('printAttribute', () => {
    test('prints attributes like the DNA source decorator', () => {
        expect(printAttribute('label', 'Hi "you"')).toBe('label="Hi &quot;you&quot;"');
        expect(printAttribute('disabled', true)).toBe('disabled');
        expect(printAttribute('label', '')).toBe('label');
        expect(printAttribute('count', 2)).toBe('count="2"');
        expect(printAttribute('items', [1])).toBe('items="[...]"');
        expect(printAttribute('data', { a: 1 })).toBe('data="{...}"');
        expect(printAttribute('onclick', () => {})).toBe('onclick="..."');
        expect(printAttribute('date', new Date('2024-01-01T00:00:00Z'))).toBe('date="2024-01-01T00:00:00.000Z"');
    });

    test('prints nothing for unset, false and default values', () => {
        expect(printAttribute('label', undefined)).toBe('');
        expect(printAttribute('label', null)).toBe('');
        expect(printAttribute('disabled', false)).toBe('');
        expect(printAttribute('size', 'm', "'m'")).toBe('');
        expect(printAttribute('count', 1, '1')).toBe('');
    });
});

describe('printHole', () => {
    test('prints the attributes of the element', () => {
        expect(printHole({ kind: 'attr', name: 'label-text', arg: 'label' }, 'Go')).toBe('label-text="Go"');
        expect(printHole({ kind: 'attr', name: 'disabled', defaultValue: 'false', arg: 'disabled' }, false)).toBe('');
    });

    test('prints values and text written in templates', () => {
        expect(printHole({ kind: 'value', arg: 'label' }, 'a<b')).toBe('"a&lt;b"');
        expect(printHole({ kind: 'text', arg: 'label' }, 3)).toBe('3');
        expect(printHole({ kind: 'text', arg: 'label' }, null)).toBe('');
    });

    test('cannot print objects and functions in templates', () => {
        expect(() => printHole({ kind: 'text', arg: 'items' }, [])).toThrow(UnprintableArgError);
        expect(() => printHole({ kind: 'value', arg: 'onClick' }, () => {})).toThrow(UnprintableArgError);
    });
});
