import { Fragment, h } from '@chialab/dna';
import { describe, expect, it } from 'vitest';
import { createDnaAdapter, dnaAdapter, dnaSource } from '../../lib/adapters/dna/index.js';

/**
 * The manifest of a `<fixture-badge>`: a `variant` property with a default and its attribute, and a `items` property
 * serialized as JSON.
 * @type {import('custom-elements-manifest').Package}
 */
const manifest = {
    schemaVersion: '2.1.0',
    modules: [
        {
            kind: 'javascript-module',
            path: 'badge.js',
            declarations: [
                {
                    kind: 'class',
                    name: 'FixtureBadge',
                    tagName: 'fixture-badge',
                    customElement: true,
                    members: [
                        { kind: 'field', name: 'variant', default: "'neutral'" },
                        { kind: 'field', name: 'count', default: '0' },
                        { kind: 'field', name: 'label' },
                    ],
                    attributes: [
                        { name: 'data-variant', fieldName: 'variant', default: "'neutral'" },
                        { name: 'label', fieldName: 'label', serialize: '(value) => value.toUpperCase()' },
                    ],
                },
            ],
        },
    ],
};

/** @param {string} tag */
const manifestOf = (tag) => (tag === 'fixture-badge' ? manifest : undefined);

describe('the source of a template of DNA', () => {
    it('writes the markup of the elements, with their children indented', () => {
        expect(dnaSource(h('div', { id: 'box' }, h('p', null, 'Text')))).toBe(
            '\n<div id="box">\n    \n    <p>\n        Text\n    </p>\n    \n</div>\n'
        );
        expect(dnaSource(h('button', { disabled: true }, 'Save'))).toBe('\n<button disabled>Save</button>\n');
        expect(dnaSource(h(Fragment, null, [h('span', null, 'A'), h('span', null, 'B')]))).toBe(
            '<span>A</span>\n<span>B</span>'
        );
    });

    it('shortens objects, arrays and functions, and leaves out styles and nulls', () => {
        const source = dnaSource(
            h('x-list', { items: [1, 2], options: { a: 1 }, onclick: () => {}, empty: null, style: 'color: red' })
        );
        expect(source).toBe('\n<x-list items="[...]" options="{...}" onclick="..."></x-list>\n');
    });

    it('leaves out the properties with the default of the manifest, and writes the others as their attributes', () => {
        const source = dnaSource(h('fixture-badge', { variant: 'neutral', count: 0, label: 'new' }), {
            manifest: manifestOf,
        });
        expect(source).toBe('\n<fixture-badge label="NEW"></fixture-badge>\n');
        expect(dnaSource(h('fixture-badge', { variant: 'danger', count: 3 }), { manifest: manifestOf })).toBe(
            '\n<fixture-badge data-variant="danger" count="3"></fixture-badge>\n'
        );
    });

    it('writes every property without the manifest of the element', () => {
        expect(dnaSource(h('fixture-badge', { variant: 'neutral' }))).toBe(
            '\n<fixture-badge variant="neutral"></fixture-badge>\n'
        );
    });
});

describe('the adapter of DNA', () => {
    it('renders the component of the stories with the args', () => {
        const vnode = /** @type {any} */ (
            dnaAdapter.render?.({ label: 'Save' }, /** @type {any} */ ({ component: 'x-button' }))
        );
        expect(vnode.type).toBe('x-button');
        expect(vnode.properties).toMatchObject({ label: 'Save' });
        expect(() => dnaAdapter.render?.({}, /** @type {any} */ ({ id: 'a--b' }))).toThrow(/"component" annotation/);
    });

    it('writes the source of a template, compact, and keeps a string as it is', () => {
        const adapter = createDnaAdapter({ manifest: manifestOf });
        const context = /** @type {any} */ ({});
        expect(adapter.toSource?.(h('fixture-badge', { variant: 'neutral', label: 'a' }), context)).toBe(
            '<fixture-badge label="A"></fixture-badge>'
        );
        expect(adapter.toSource?.('<b>As is</b>', context)).toBe('<b>As is</b>');
        expect(dnaAdapter.toSource?.(h('div', null, h('p', null, 'Text')), context)).toBe(
            '<div>\n    <p>\n        Text\n    </p>\n</div>'
        );
    });
});
