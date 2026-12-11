import { expect } from 'vitest';

/**
 * The options of the visual regression of a story that checks the text it renders. Before the render, the previous story
 * is unmounted and the frame has its size again.
 * @param {string} text
 */
export const expectText = (text) => ({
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
