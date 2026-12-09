import { describe, expect, test } from 'vitest';
import { prepareHeadings, slugify, tocHtml, uniqueId } from '../src/docs/headings.ts';

describe('slugify', () => {
    test('makes an id of a text, without accents and symbols', () => {
        expect(slugify('Perché usarlo? (Sì)')).toBe('perche-usarlo-si');
        expect(slugify('***')).toBe('');
    });
});

describe('uniqueId', () => {
    test('numbers the ids already used', () => {
        const used = new Set<string>();
        expect(uniqueId('Usage', used)).toBe('usage');
        expect(uniqueId('Usage', used)).toBe('usage-2');
        expect(uniqueId('', used)).toBe('section');
        expect(uniqueId('Other', used, 'custom')).toBe('custom');
    });
});

describe('prepareHeadings', () => {
    test('gives an id and an anchor to the headings of the page, and lists them', () => {
        const { html, headings } = prepareHeadings(
            '<h1>Title</h1><h2>Usage</h2><h3 id="a">A &amp; B</h3><h2>Usage</h2>'
        );
        expect(headings).toEqual([
            { id: 'usage', level: 2, text: 'Usage' },
            { id: 'a', level: 3, text: 'A & B' },
            { id: 'usage-2', level: 2, text: 'Usage' },
        ]);
        expect(html).toBe(
            '<h1>Title</h1>' +
                '<h2 id="usage">Usage<a class="wb-docs-anchor" href="#usage" aria-label="Link to this section">#</a></h2>' +
                '<h3 id="a">A &amp; B<a class="wb-docs-anchor" href="#a" aria-label="Link to this section">#</a></h3>' +
                '<h2 id="usage-2">Usage<a class="wb-docs-anchor" href="#usage-2" aria-label="Link to this section">#</a></h2>'
        );
    });
});

describe('tocHtml', () => {
    test('lists the headings, from two', () => {
        expect(tocHtml([{ id: 'a', level: 2, text: 'A' }])).toBe('');
        expect(
            tocHtml([
                { id: 'a', level: 2, text: 'A <b>' },
                { id: 'b', level: 3, text: 'B' },
            ])
        ).toBe(
            '<p class="wb-docs-toc-title">On this page</p><ul class="wb-docs-toc-list">' +
                '<li><a class="wb-docs-toc-link" data-level="2" href="#a">A &#60;b&#62;</a></li>' +
                '<li><a class="wb-docs-toc-link" data-level="3" href="#b">B</a></li></ul>'
        );
    });
});
