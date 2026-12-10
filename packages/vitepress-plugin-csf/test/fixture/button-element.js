/** A button of the fixture. */
export class FixtureButton extends HTMLElement {
    /** The label of the button. */
    label = 'Save';

    /** The variant of the button. */
    variant = 'primary';
}

customElements.define('fixture-button', FixtureButton);
