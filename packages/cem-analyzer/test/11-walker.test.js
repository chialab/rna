import { describe, expect, it } from 'vitest';
import { createSourceFile } from '../lib/index.js';
import { ANY_CHILD, walk } from '../lib/walker.js';

/**
 * The program of some code.
 * @param {string} code
 */
const programOf = async (code) => (await createSourceFile('./test.ts', code)).program;

const CODE = /* ts */ `
import { a } from './a.js';
export class Foo extends Bar {
    value = call(1, 'two');
    method() {
        return [a, null, b];
    }
}
const baz = () => 1;
`;

describe('11-walker', () => {
    it('visits the nodes depth first, in the order of their keys', async () => {
        const program = await programOf(CODE);
        /** @type {string[]} */
        const types = [];
        const result = walk(program, (node) => {
            types.push(node.type);
        });

        expect(result).toBeUndefined();
        expect(types).toMatchSnapshot();
    });

    it('skips the root and the ignored branches', async () => {
        const program = await programOf(CODE);
        /** @type {string[]} */
        const types = [];
        walk(
            program,
            (node) => {
                types.push(node.type);
            },
            {
                skipRoot: true,
                ignoreBranches: {
                    ClassBody: ANY_CHILD,
                    VariableDeclarator: ['init'],
                },
            }
        );

        expect(types).not.toContain('Program');
        expect(types).not.toContain('PropertyDefinition');
        expect(types).not.toContain('ArrowFunctionExpression');
        expect(types).toContain('ClassBody');
        expect(types).toMatchSnapshot();
    });

    it('stops at the first value that is not null or undefined, and returns it', async () => {
        const program = await programOf(CODE);
        /** @type {string[]} */
        const types = [];
        const result = walk(program, (node) => {
            types.push(node.type);
            if (node.type === 'Literal') {
                return 0;
            }
        });

        expect(result).toBe(0);
        expect(types.at(-1)).toBe('Literal');
        expect(types).not.toContain('MethodDefinition');
    });

    it('awaits the callbacks that return a promise, in the same order', async () => {
        const program = await programOf(CODE);
        /** @type {string[]} */
        const sync = [];
        walk(program, (node) => {
            sync.push(node.type);
        });

        /** @type {string[]} */
        const types = [];
        const result = walk(program, (node) => {
            if (node.type === 'Identifier') {
                return new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
                    types.push(node.type);
                });
            }
            types.push(node.type);
        });

        expect(result).toBeInstanceOf(Promise);
        expect(await result).toBeUndefined();
        expect(types).toEqual(sync);
    });

    it('stops at the first value of a promise that is not null or undefined, and returns it', async () => {
        const program = await programOf(CODE);
        /** @type {string[]} */
        const types = [];
        const result = await walk(program, async (node) => {
            types.push(node.type);
            if (node.type === 'MethodDefinition') {
                return false;
            }
        });

        expect(result).toBe(false);
        expect(types.at(-1)).toBe('MethodDefinition');
        expect(types).not.toContain('ArrowFunctionExpression');
    });

    it('throws for a node of an unknown type', () => {
        expect(() => walk(/** @type {any} */ ({ type: 'Unknown' }), () => {})).toThrow(TypeError);
    });
});
