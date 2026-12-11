import preview from './preview.js';

const meta = preview.meta({
    title: 'Fixture/Factory',
    args: { label: 'Delete' },
    /** The render of the stories without their own. */
    render: ({ label }) => `<button>${label}</button>`,
});

/** No name: it is named after its export. */
export const PrimaryAction = meta.story({ render: () => '<button>Save</button>' });

/** No render: the one of the meta, with the args of the meta. */
export const Danger = meta.story();

/** Extends a story: its render, its own name and args. */
export const Named = Danger.extend({ name: 'Named button', args: { label: 'Cancel' } });

/** Not a story. */
export const items = ['a', 'b'];
