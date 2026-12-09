import { describe, expect, test } from 'vitest';
import { parseControlValue, resolveControls } from '../src/shell/controls.ts';

describe('resolveControls', () => {
    test('uses argTypes, infers from args and hides control: false', () => {
        const specs = resolveControls(
            {
                align: { options: ['start', 'end'], control: { type: 'select', labels: { start: 'Start' } } },
                hidden: { control: false },
                size: { control: { type: 'number' }, table: { category: 'layout', defaultValue: { summary: '"4"' } } },
            },
            { open: true, label: 'Hi', data: { a: 1 }, hidden: 1, count: 2 }
        );
        const byName = Object.fromEntries(specs.map((spec) => [spec.name, spec]));
        expect(Object.keys(byName).sort()).toEqual(['align', 'count', 'data', 'label', 'open', 'size']);
        expect(byName.align).toMatchObject({ kind: 'select', options: ['start', 'end'], labels: { start: 'Start' } });
        expect(byName.open?.kind).toBe('boolean');
        expect(byName.label?.kind).toBe('text');
        expect(byName.count?.kind).toBe('number');
        expect(byName.data?.kind).toBe('json');
        expect(byName.size).toMatchObject({ category: 'layout', defaultValue: '4' });
    });

    test('args without an argType and without a value are not controls', () => {
        expect(resolveControls({}, { missing: undefined })).toEqual([]);
    });
});

describe('parseControlValue', () => {
    test('converts raw field values', () => {
        expect(parseControlValue({ name: 'n', kind: 'number', category: '' }, '3')).toBe(3);
        expect(parseControlValue({ name: 'n', kind: 'number', category: '' }, 'x')).toBeUndefined();
        expect(parseControlValue({ name: 'n', kind: 'json', category: '' }, '{"a":1}')).toEqual({ a: 1 });
        expect(parseControlValue({ name: 'n', kind: 'json', category: '' }, '{')).toBeUndefined();
        expect(parseControlValue({ name: 'n', kind: 'select', category: '', options: [1, 2] }, '2')).toBe(2);
    });
});
