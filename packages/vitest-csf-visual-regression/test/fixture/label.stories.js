import { expect } from 'vitest';

/**
 * The text of the rendered story. Before the render, the previous story is unmounted and the frame has its size
 * again.
 */
const expectText = (text) => ({
    beforeRender: () => {
        expect(globalThis.mounted?.size ?? 0).toBe(0);
        expect(window.innerWidth).toBeLessThan(1000);
    },
    afterRender: ({ canvasElement }) => {
        expect(canvasElement.textContent).toBe(text);
        // The padding of the options of the meta.
        expect(canvasElement.style.padding).toBe('4px');
    },
});

export default {
    title: 'Label',
    component: 'fixture-label',
    args: { label: 'Meta' },
    // Not a story: an export of the module for other stories.
    excludeStories: ['shared'],
    visualRegression: { padding: 4 },
};

export const shared = { label: 'Shared' };

/** A story wider than the frame: the frame is resized for its screenshot. */
export const Big = {
    args: { label: 'Big' },
    visualRegression: { ...expectText('[(Big)]'), width: 1200 },
};

/** No render: the meta args and the render of the adapter, with the decorators of the project and of the preview. */
export const Default = {
    visualRegression: expectText('[(Meta)]'),
};

export const Custom = {
    name: 'Custom label',
    args: { label: 'Story' },
    render: (args) => args.label.toUpperCase(),
    visualRegression: expectText('[(STORY)]'),
};

/** A story that is not tested. */
export const Untested = {
    tags: ['!test'],
    visualRegression: expectText('never rendered'),
};
