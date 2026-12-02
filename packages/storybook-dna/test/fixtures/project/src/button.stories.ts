import { html } from '@chialab/dna';
import './my-button.js';
/** Buttons docs from meta. */
export default { component: 'my-button', args: { label: 'Hello' } };
/** The default. */
export const Default = {};
export const Disabled = { args: { disabled: true, size: 's' } };
export const Custom = { render: (args) => html`
    <my-button label-text=${args.label} data-x=${args.unknown}>Text</my-button>
` };
export const Code = { parameters: { docs: { source: { code: '<my-button></my-button>' } } } };
