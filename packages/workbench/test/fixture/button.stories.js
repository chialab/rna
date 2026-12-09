import './button-element.js';

export default { title: 'Fixture/Button', component: 'fixture-button' };

export const Primary = { args: { label: 'Save' } };

export const Secondary = { name: 'Second button', args: { label: 'Cancel' } };

/** Rendered in a frame of the preview by the docs. */
export const Framed = { args: { label: 'Framed' }, parameters: { docs: { story: { inline: false } } } };
