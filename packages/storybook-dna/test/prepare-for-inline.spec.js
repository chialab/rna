// @vitest-environment jsdom
import { h } from '@chialab/dna';
import { describe, expect, test } from 'vitest';
import { prepareForInline } from '../lib/docs/prepareForInline.js';

describe('prepareForInline', () => {
    test('returns a React element wrapping the DNA story', () => {
        const element = /** @type {any} */ (prepareForInline(() => h('div')));

        expect(element.$$typeof).toBeDefined();
        expect(typeof element.type).toBe('function');
    });

    test('renders the story into the wrapper on mount', () => {
        const element = /** @type {any} */ (prepareForInline(() => h('p', {}, 'inline')));
        const story = new element.type({});
        const wrapper = document.createElement('div');
        story.wrapperRef.current = wrapper;

        // The wrapper element is created by `render()`, mounting is driven by React.
        expect(story.render().type).toBe('div');
        story.componentDidMount();

        expect(wrapper.querySelector('p')?.textContent).toBe('inline');
    });
});
