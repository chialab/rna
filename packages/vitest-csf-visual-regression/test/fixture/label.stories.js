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
    afterRender: ({ canvasElement }) => expect(canvasElement.textContent).toBe(text),
});

export default {
    title: 'Label',
    component: 'fixture-label',
    args: { label: 'Meta' },
};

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
