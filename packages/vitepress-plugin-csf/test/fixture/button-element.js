/** A button of the fixture. */
export class FixtureButton extends HTMLElement {
    /** The label of the button. */
    label = 'Save';

    /** The variant of the button: `primary` or **secondary**, not <b>this</b>. */
    variant = 'primary';
}

customElements.define('fixture-button', FixtureButton);
