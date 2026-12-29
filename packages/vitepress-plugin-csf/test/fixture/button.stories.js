import './button.css';

export default {
    title: 'Fixture/Button',
    component: 'fixture-button',
    tags: ['beta'],
    args: { label: 'Delete' },
    /** The render of the stories without their own. */
    render: ({ label }) => `<button>${label}</button>`,
};

/** No name: it is named after its export. */
export const PrimaryAction = { render: () => '<button>Save</button>' };

export const Secondary = { name: 'Second button', render: () => '<button>Cancel</button>' };

/** No render: the one of the meta, with the args of the meta. */
export const Danger = { parameters: { controls: { exclude: ['variant'] } } };

/** A render that reads the parameters, and a decorator. */
export const WithParameters = {
    parameters: { label: 'Parameter' },
    decorators: [(storyFn) => `<div>${storyFn()}</div>`],
    render: (_args, { parameters }) => `<button>${parameters.label}</button>`,
};

/** A story in a frame of the docs. */
export const Framed = {
    parameters: { docs: { story: { inline: false } } },
    render: () => '<button>Framed</button>',
};

/** A story the sidebar does not list. */
export const Hidden = { tags: ['internal'], render: () => '<button>Hidden</button>' };
