// @vitest-environment jsdom
import { Component, define, Fragment, h } from '@chialab/dna';
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { sourceDecorator, vnodeToString } from '../lib/docs/sourceDecorator.js';

const emitTransformCode = vi.hoisted(() => vi.fn());
vi.mock('storybook/internal/preview-api', async (importOriginal) => ({
    ...(await importOriginal()),
    useEffect: (/** @type {() => void} */ effect) => effect(),
    emitTransformCode,
}));

beforeAll(() => {
    class SourceElement extends Component {
        static get properties() {
            return {
                label: { type: String, attribute: 'label', defaultValue: 'Default' },
                itemCount: { type: Number, attribute: 'item-count' },
                disabled: Boolean,
            };
        }
    }
    define('test-source', SourceElement);
});

beforeEach(() => emitTransformCode.mockClear());

describe('vnodeToString', () => {
    test('serializes nullish and primitive values', () => {
        expect(vnodeToString(null)).toBe('');
        expect(vnodeToString(undefined)).toBe('');
        expect(vnodeToString('text')).toBe('text');
        expect(vnodeToString(0)).toBe('');
        expect(vnodeToString(12)).toBe('12');
    });

    test('serializes arrays and fragments, one node per line', () => {
        expect(
            vnodeToString([h('hr'), h('hr')])
                .replace(/\n+/g, '\n')
                .trim()
        ).toBe('<hr />\n<hr />');
        expect(vnodeToString(h(Fragment, {}, h('hr'))).trim()).toBe('<hr />');
    });

    test('serializes attributes', () => {
        expect(vnodeToString(h('div', { id: 'a', title: 'He said "hi"' }))).toContain(
            '<div id="a" title="He said &quot;hi&quot;"></div>'
        );
    });

    test('skips ref, class, style, nullish and false values', () => {
        const node = /** @type {any} */ ({
            type: 'div',
            properties: { ref: () => {}, class: 'a', style: { color: 'red' }, a: null, b: undefined, c: false },
        });
        expect(vnodeToString(node).trim()).toBe('<div></div>');
    });

    test('serializes boolean and empty attributes without value', () => {
        expect(vnodeToString(h('input', { disabled: true, value: '' })).trim()).toBe('<input disabled value />');
    });

    test('summarizes objects, arrays, dates and functions', () => {
        const node = h('div', { a: [1], b: { c: 1 }, d: new Date('2020-01-01T00:00:00.000Z'), e: () => {} });
        const source = vnodeToString(node);

        expect(source).toContain('a="[...]"');
        expect(source).toContain('b="{...}"');
        expect(source).toContain('d="2020-01-01T00:00:00.000Z"');
        expect(source).toContain('e="..."');
    });

    test('summarizes JSON strings', () => {
        expect(vnodeToString(h('div', { a: '[1, 2]', b: '{"c":1}' }))).toContain('a="[...]" b="{...}"');
    });

    test('ignores the style element', () => {
        expect(vnodeToString(h('style', {}, 'a { color: red }'))).toBe('');
    });

    test('keeps inline children on the same line and indents block children', () => {
        expect(vnodeToString(h('span', {}, 'text'))).toBe('<span>text</span>');
        expect(
            vnodeToString(h('div', {}, h('p', {}, 'a')))
                .replace(/\n\s*\n/g, '\n')
                .trim()
        ).toBe('<div>\n    <p>\n        a\n    </p>\n</div>');
    });

    test('serializes components as tags with the attribute name and skips default values', () => {
        const source = vnodeToString(
            h('test-source', { label: 'Default', itemCount: 2, disabled: true, other: 'x' })
        ).trim();

        expect(source).toBe('<test-source item-count="2" disabled other="x"></test-source>');
    });

    test('serializes function components as self-closing tags', () => {
        function MyComponent() {
            return h('div');
        }

        expect(vnodeToString(h(MyComponent, { a: 1 }))).toBe('<MyComponent a="1" />');
    });
});

describe('sourceDecorator', () => {
    const story = h('test-source', { label: 'Hello' });

    /**
     * @param {Record<string, unknown>} parameters
     */
    const context = (parameters) => /** @type {any} */ ({ parameters });

    test('returns the story untouched', () => {
        expect(sourceDecorator(() => story, context({ __isArgsStory: true }))).toBe(story);
    });

    test('emits the source of args stories', () => {
        const ctx = context({ __isArgsStory: true });
        sourceDecorator(() => story, ctx);

        expect(emitTransformCode).toHaveBeenCalledOnce();
        expect(emitTransformCode.mock.calls[0][0].trim()).toBe('<test-source label="Hello"></test-source>');
        expect(emitTransformCode.mock.calls[0][1]).toBe(ctx);
    });

    test('does not emit for stories that are not driven by args', () => {
        sourceDecorator(() => story, context({}));

        expect(emitTransformCode).not.toHaveBeenCalled();
    });

    test('does not emit when the code is provided by the user', () => {
        sourceDecorator(() => story, context({ __isArgsStory: true, docs: { source: { code: 'custom' } } }));
        sourceDecorator(() => story, context({ __isArgsStory: true, docs: { source: { type: 'code' } } }));

        expect(emitTransformCode).not.toHaveBeenCalled();
    });

    test('emits when the source type is dynamic even without args', () => {
        sourceDecorator(() => story, context({ docs: { source: { type: 'dynamic' } } }));

        expect(emitTransformCode).toHaveBeenCalledOnce();
    });
});
