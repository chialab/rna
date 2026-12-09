export default { title: 'Fixture/Button' };

/** No name: it is named after its export. */
export const PrimaryAction = { render: () => '<button>Save</button>' };

export const Secondary = { name: 'Second button', render: () => '<button>Cancel</button>' };
