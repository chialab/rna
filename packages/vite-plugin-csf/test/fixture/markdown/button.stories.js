export default {
    title: 'Fixture/Button',
    args: { label: 'Delete' },
    /** The render of the stories without their own. */
    render: ({ label }) => `<button>${label}</button>`,
};

/** No name: it is named after its export. */
export const PrimaryAction = { render: () => '<button>Save</button>' };

export const Secondary = { name: 'Second button', render: () => '<button>Cancel</button>' };

/** No render: the one of the meta, with the args of the meta. */
export const Danger = {};

/** A render that reads the parameters, and a decorator: composed like in the page of a story. */
export const WithParameters = {
    parameters: { label: 'Parameter' },
    decorators: [(storyFn) => `<div>${storyFn()}</div>`],
    render: (_args, { parameters }) => `<button>${parameters.label}</button>`,
};

/** A source with a code fence. */
export const Markdown = { render: () => '```js\nconsole.log(1);\n```' };
