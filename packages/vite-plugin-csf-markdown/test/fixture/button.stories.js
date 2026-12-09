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

/** A source with a code fence. */
export const Markdown = { render: () => '```js\nconsole.log(1);\n```' };
