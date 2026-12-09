/** A button of the fixture. */
export class FixtureButton extends HTMLElement {
    /** The label of the button. */
    label = 'Save';

    connectedCallback() {
        this.textContent = this.label;
    }
}

customElements.define('fixture-button', FixtureButton);
