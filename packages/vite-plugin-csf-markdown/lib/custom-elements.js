/**
 * A registry of custom elements for Node, where the pages run: the modules of the elements define them, and nothing
 * upgrades them.
 */
class CustomElementsRegistry {
    /** @type {Map<string, CustomElementConstructor>} */
    elements = new Map();

    /**
     * @param {string} name
     * @param {CustomElementConstructor} ctr
     */
    define(name, ctr) {
        this.elements.set(name, ctr);
    }

    /**
     * @param {string} name
     * @returns {CustomElementConstructor | undefined}
     */
    get(name) {
        return this.elements.get(name);
    }

    /**
     * @returns {Promise<CustomElementConstructor>}
     */
    whenDefined() {
        return new Promise(() => {
            // Never: nothing is upgraded.
        });
    }

    initialize() {
        // Nothing to upgrade.
    }

    /**
     * @param {CustomElementConstructor} ctr
     * @returns {string | null}
     */
    getName(ctr) {
        for (const [name, decl] of this.elements) {
            if (decl === ctr) {
                return name;
            }
        }
        return null;
    }

    upgrade() {
        // Nothing to upgrade.
    }
}

globalThis.customElements ??= /** @type {CustomElementRegistry} */ (
    /** @type {unknown} */ (new CustomElementsRegistry())
);
