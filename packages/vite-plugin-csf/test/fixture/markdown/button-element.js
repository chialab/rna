/** A button of the fixture. */
export class FixtureButton extends HTMLElement {
    /** The label of the button. */
    label = 'Save';

    /** The template of the icon. */
    icon = `<svg></svg>`;
}

customElements.define('fixture-button', FixtureButton);
