import { Component, customElement, h, property } from '@chialab/dna';
import { describe, expect, it } from 'vitest';
import { dnaAdapter } from '../../lib/adapters/dna/index.js';

/** An element with a property of DNA: its default, and its attribute. */
class FixtureCounter extends Component {}
property({ type: Number, attribute: 'data-count', defaultValue: 1 })(FixtureCounter.prototype, 'count');
customElement('fixture-counter')(FixtureCounter);

describe('the adapter of DNA, in the browser', () => {
    it('mounts a template, a string of HTML and a node in the canvas, and cleans up', () => {
        const canvas = document.createElement('div');
        document.body.append(canvas);
        const context = /** @type {any} */ ({ name: 'Story' });

        const cleanup = dnaAdapter.mount(h('fixture-counter', { count: 2 }), canvas, context);
        const wrapper = /** @type {HTMLElement} */ (canvas.firstElementChild);
        expect(wrapper.dataset.storyName).toBe('Story');
        expect(wrapper.style.display).toBe('contents');
        expect(/** @type {any} */ (wrapper.querySelector('fixture-counter'))?.count).toBe(2);
        cleanup?.();
        expect(canvas.innerHTML).toBe('');

        dnaAdapter.mount('<fixture-counter></fixture-counter>', canvas, context);
        expect(canvas.querySelector('fixture-counter')).toBeInstanceOf(FixtureCounter);

        const node = document.createElement('span');
        dnaAdapter.mount(node, canvas, context);
        expect(canvas.querySelector('span')).toBe(node);
        expect(dnaAdapter.toSource?.(node, context)).toBe('');
        canvas.remove();
    });

    it('reads the defaults and the attributes of the properties from the class of an element', () => {
        const context = /** @type {any} */ ({});
        expect(dnaAdapter.toSource?.(h('fixture-counter', { count: 1 }), context)).toBe(
            '<fixture-counter></fixture-counter>'
        );
        expect(dnaAdapter.toSource?.(h('fixture-counter', { count: 5 }), context)).toBe(
            '<fixture-counter data-count="5"></fixture-counter>'
        );
    });
});
