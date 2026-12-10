import { describe, expect, it } from 'vitest';
import { codeBlock, inlineCode } from '../../lib/markdown/utils.js';

describe('inlineCode', () => {
    it('writes a text between backticks', () => {
        expect(inlineCode('string')).toBe('`string`');
    });

    it('uses more backticks than the text has', () => {
        expect(inlineCode('a`b')).toBe('``a`b``');
        expect(inlineCode('`a`')).toBe('`` `a` ``');
    });

    it('keeps a type of more lines on one line', () => {
        expect(inlineCode('{\n- a: string\n}')).toBe('`{ - a: string }`');
    });
});

describe('codeBlock', () => {
    it('writes a fenced code block', () => {
        expect(codeBlock('x', 'js')).toBe('```js\nx\n```');
    });

    it('uses a fence longer than the fences of the code', () => {
        expect(codeBlock('```js\nx\n```', 'md')).toBe('````md\n```js\nx\n```\n````');
    });
});
