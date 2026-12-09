// The markdown of the docs imports it in Node, where there is no DOM: there it is only registered.

/** A button of the fixture. */
export class FixtureButton extends (globalThis.HTMLElement ?? class {}) {
    /** The label of the button. */
    label = 'Save';

    connectedCallback() {
        this.textContent = this.label;
    }
}

customElements.define('fixture-button', FixtureButton);
