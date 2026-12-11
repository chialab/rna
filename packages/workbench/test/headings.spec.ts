import { describe, expect, test } from 'vitest';
import { prepareHeadings, slugify, tocHtml, uniqueId } from '../src/docs/headings.ts';
import * as styles from '../src/docs/styles.ts';

const anchor = (id: string): string =>
    `<a class="wb-docs-anchor ${styles.anchor}" href="#${id}" aria-label="Link to this section">#</a>`;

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
    test('leaves out the subtitle of the page, an h2 right after the h1', () => {
        const { html, headings } = prepareHeadings('<h1>Title</h1>\n<h2>A subtitle.</h2>\n<h2>Usage</h2>');
        expect(headings).toEqual([{ id: 'usage', level: 2, text: 'Usage' }]);
        expect(html).toBe(
            '<h1>Title</h1>\n<h2>A subtitle.</h2>\n' +
                `<h2 class="${styles.heading}" id="usage">Usage${anchor('usage')}</h2>`
        );
    });

    test('gives an id and an anchor to the headings of the page, and lists them', () => {
        const { html, headings } = prepareHeadings(
            '<h1>Title</h1><p>Intro</p><h2>Usage</h2><h3 id="a">A &amp; B</h3><h2>Usage</h2>'
        );
        expect(headings).toEqual([
            { id: 'usage', level: 2, text: 'Usage' },
            { id: 'a', level: 3, text: 'A & B' },
            { id: 'usage-2', level: 2, text: 'Usage' },
        ]);
        expect(html).toBe(
            '<h1>Title</h1><p>Intro</p>' +
                `<h2 class="${styles.heading}" id="usage">Usage${anchor('usage')}</h2>` +
                `<h3 class="${styles.heading}" id="a">A &amp; B${anchor('a')}</h3>` +
                `<h2 class="${styles.heading}" id="usage-2">Usage${anchor('usage-2')}</h2>`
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
            `<p class="${styles.tocTitle}">On this page</p><ul class="${styles.tocList}">` +
                `<li><a class="${styles.tocLink}" href="#a">A &#60;b&#62;</a></li>` +
                `<li><a class="${styles.tocSubLink}" href="#b">B</a></li></ul>`
        );
    });
});

describe('textOf', () => {
    test('leaves no tag in the text of a heading', () => {
        const { headings } = prepareHeadings('<h2><<b>script>alert(1)<</b>/script>&lt;b&gt;</h2>');
        expect(headings[0]?.text).not.toMatch(/<script/i);
        expect(headings[0]?.text).toContain('<b>');
    });
});
