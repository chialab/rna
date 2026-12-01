// @vitest-environment jsdom
import { Component, define, h } from '@chialab/dna';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import * as entryPreview from '../lib/entry-preview.js';
import { render, renderToCanvas } from '../lib/render.js';

beforeAll(() => {
    class TestElement extends Component {
        static get properties() {
            return { label: String };
        }

        render() {
            return h('b', {}, this.label);
        }
    }
    define('test-render', TestElement);
});

/** @type {HTMLElement} */
let canvas;
afterEach(() => canvas?.remove());

/**
 * @param {unknown} result
 * @param {Record<string, unknown>} [overrides]
 */
function renderContext(result, overrides = {}) {
    canvas = document.createElement('div');
    document.body.append(canvas);

    return {
        context: /** @type {any} */ ({
            storyFn: () => result,
            title: 'Title',
            name: 'Story',
            showMain: vi.fn(),
            showError: vi.fn(),
            forceRemount: true,
            ...overrides,
        }),
        canvas,
    };
}

describe('entry preview', () => {
    test('declares the renderer and the render functions', () => {
        expect(entryPreview.parameters).toEqual({ renderer: 'dna' });
        expect(entryPreview.render).toBe(render);
        expect(entryPreview.renderToCanvas).toBe(renderToCanvas);
    });
});

describe('render', () => {
    test('renders the component of the story with the args', () => {
        const result = /** @type {any} */ (
            render({ label: 'Hello' }, /** @type {any} */ ({ id: 'a--b', component: 'test-render' }))
        );

        expect(result.type).toBe('test-render');
        expect(result.properties).toMatchObject({ label: 'Hello' });
    });

    test('throws when the component annotation is missing', () => {
        expect(() => render({}, /** @type {any} */ ({ id: 'a--b' }))).toThrow(
            'Unable to render story a--b as the component annotation is missing from the default export'
        );
    });
});

describe('renderToCanvas', () => {
    test('renders a virtual node', () => {
        const { context, canvas } = renderContext(h('test-render', { label: 'vnode' }));
        renderToCanvas(context, canvas);

        expect(context.showMain).toHaveBeenCalledOnce();
        expect(canvas.querySelector('test-render')?.textContent).toBe('vnode');
        expect(canvas.firstElementChild?.getAttribute('data-story-name')).toBe('Story');
    });

    test('renders an HTML string', () => {
        const { context, canvas } = renderContext('<test-render label="html"></test-render>');
        renderToCanvas(context, canvas);

        expect(canvas.querySelector('test-render')?.textContent).toBe('html');
    });

    test('renders a DOM node', () => {
        const element = document.createElement('p');
        element.textContent = 'node';
        const { context, canvas } = renderContext(element);
        renderToCanvas(context, canvas);

        expect(canvas.querySelector('p')?.textContent).toBe('node');
    });

    test('reports errors thrown while rendering', () => {
        const { context } = renderContext(h('test-render', { label: 'x' }), { forceRemount: false });
        renderToCanvas(context, /** @type {any} */ (null));

        expect(context.showMain).toHaveBeenCalledOnce();
        expect(context.showError).toHaveBeenCalledWith({
            title: 'An error occurred rendering the story: "Story" of "Title".',
            description: expect.any(String),
        });
    });

    test('clears the canvas when the cleanup function is called', () => {
        const { context, canvas } = renderContext(h('test-render', { label: 'x' }));
        const cleanup = /** @type {() => void} */ (renderToCanvas(context, canvas));
        expect(canvas.children.length).toBe(1);

        cleanup();
        expect(canvas.children.length).toBe(0);
    });

    test('updates the story without remounting the element', () => {
        const { context, canvas } = renderContext(h('test-render', { label: 'one' }), { forceRemount: false });
        renderToCanvas(context, canvas);
        const element = canvas.querySelector('test-render');

        context.storyFn = () => h('test-render', { label: 'two' });
        renderToCanvas(context, canvas);

        expect(canvas.querySelector('test-render')).toBe(element);
        expect(element?.textContent).toBe('two');
    });
});
