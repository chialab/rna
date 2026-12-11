import { expectText } from './expect-text.js';
import preview from './factory-preview.js';

const meta = preview.meta({
    title: 'Factory',
    component: 'fixture-factory',
    args: { label: 'Meta' },
    visualRegression: { padding: 4 },
});

/** Not a story: an export of the module for other tools, with no need to exclude it. */
export const items = ['a', 'b'];

/** No render: the meta args and the render of the adapter, with the decorators of the preview of the story and of the tests. */
export const Default = meta.story({
    visualRegression: expectText('[<Meta>]'),
});

export const Custom = meta.story({
    name: 'Custom label',
    args: { label: 'Story' },
    render: (args) => args.label.toUpperCase(),
    visualRegression: expectText('[<STORY>]'),
});

/** A story wider than the frame: the frame is resized for its screenshot. */
export const Big = Default.extend({
    args: { label: 'Big' },
    visualRegression: { ...expectText('[<Big>]'), width: 1200 },
});

/** Extends a story with a render: its render, and no name of its own: it is named after its export. */
export const Variant = Custom.extend({
    args: { label: 'Variant' },
    visualRegression: expectText('[<VARIANT>]'),
});

/** A story that is not tested. */
export const Untested = meta.story({
    tags: ['!test'],
    visualRegression: expectText('never rendered'),
});
