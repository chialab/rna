import { $parse, render as dnaRender, h } from '@chialab/dna';
import { dnaSource } from './source.js';

export { dnaSource } from './source.js';

/**
 * @import { Adapter, RenderFn } from '../../types.js'
 */

/**
 * @typedef {import('./source.js').DnaSourceOptions} DnaAdapterOptions
 */

/**
 * The default render of the stories of DNA: `<component {...args} />`, as in `@chialab/storybook-dna`.
 * @type {RenderFn<unknown>}
 */
const defaultRender = (args, { id, component }) => {
    if (!component) {
        throw new Error(`Unable to render story ${id}: the "component" annotation is missing from the default export.`);
    }
    return h(/** @type {never} */ (component), /** @type {never} */ (args));
};

/**
 * The adapter of the stories of [DNA](https://github.com/chialab/dna), for the `adapter` of the project annotations:
 * the stories return a template of DNA (or a string of HTML, or a node), mounted in the canvas with the render of DNA,
 * and their source is the markup of the template (`dnaSource`).
 * @param {DnaAdapterOptions} [options]
 * @returns {Adapter<unknown>}
 */
export function createDnaAdapter(options = {}) {
    return {
        render: defaultRender,

        toSource(result) {
            if (typeof result === 'string') {
                return result;
            }
            // A node has no source, and in Node (the markdown of the docs) there is no DOM.
            if (typeof Node !== 'undefined' && result instanceof Node) {
                return '';
            }
            return dnaSource(/** @type {never} */ (result), options)
                .replace(/\n\s*\n+/g, '\n')
                .trim();
        },

        mount(result, canvasElement, { name }) {
            const containerAttrs = { key: name, style: { display: 'contents' }, 'data-story-name': name };
            dnaRender(null, canvasElement);
            canvasElement.innerHTML = '';

            if (typeof result === 'string') {
                dnaRender(h('div', containerAttrs, $parse(result)), canvasElement);
                customElements.upgrade(canvasElement);
            } else {
                dnaRender(h('div', containerAttrs, /** @type {never} */ (result)), canvasElement);
            }

            return () => {
                dnaRender(null, canvasElement);
                canvasElement.innerHTML = '';
            };
        },
    };
}

/** The adapter of the stories of DNA, without the manifests of the elements: the source reads their classes. */
export const dnaAdapter = createDnaAdapter();
