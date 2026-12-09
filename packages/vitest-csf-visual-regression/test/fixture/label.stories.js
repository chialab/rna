import { expect } from 'vitest';

/** The text of the rendered story. */
const expectText = (text) => ({
    afterRender: ({ canvasElement }) => expect(canvasElement.textContent).toBe(text),
});

export default {
    title: 'Label',
    component: 'fixture-label',
    args: { label: 'Meta' },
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
