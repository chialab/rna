import { describe, expect, test } from 'vitest';
import { toCloneable } from '../src/shell/protocol.ts';

describe('toCloneable', () => {
    test('keeps the objects referenced more than once', () => {
        const shared = { a: 1 };
        const list = [shared, shared];
        expect(toCloneable({ a: shared, b: shared, list, nested: { list } })).toEqual({
            a: { a: 1 },
            b: { a: 1 },
            list: [{ a: 1 }, { a: 1 }],
            nested: { list: [{ a: 1 }, { a: 1 }] },
        });
    });

    test('drops the cycles', () => {
        const node: Record<string, unknown> = { name: 'root' };
        node.self = node;
        node.children = [{ parent: node, name: 'child' }];
        expect(toCloneable(node)).toEqual({ name: 'root', children: [{ name: 'child' }] });
    });

    test('drops the functions and writes the BigInts as strings', () => {
        expect(toCloneable({ fn: () => 1, big: 10n, list: [1n] })).toEqual({ big: '10', list: ['1'] });
        expect(toCloneable(10n)).toBe('10');
        expect(toCloneable(undefined)).toBe(null);
    });
});
