/**
 * A registry of custom elements for Node, where the pages run: the modules of the elements define them, and nothing
 * upgrades them.
 */
class CustomElementsRegistry {
    /** @type {Map<string, CustomElementConstructor>} */
    elements = new Map();

    /** @type {Map<string, PromiseWithResolvers<CustomElementConstructor>>} */
    pending = new Map();

    /**
     * @param {string} name
     * @param {CustomElementConstructor} ctr
     */
    define(name, ctr) {
        this.elements.set(name, ctr);
        this.pending.get(name)?.resolve(ctr);
        this.pending.delete(name);
    }

    /**
     * @param {string} name
     * @returns {CustomElementConstructor | undefined}
     */
    get(name) {
        return this.elements.get(name);
    }

    /**
     * Like in a browser, resolved once the element is defined.
     * @param {string} name
     * @returns {Promise<CustomElementConstructor>}
     */
    whenDefined(name) {
        const ctr = this.elements.get(name);
        if (ctr) {
            return Promise.resolve(ctr);
        }
        let pending = this.pending.get(name);
        if (!pending) {
            pending = Promise.withResolvers();
            this.pending.set(name, pending);
        }
        return pending.promise;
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

/**
 * The registry of the pages: the same in every rendering, where the modules of the elements, evaluated once, defined
 * them.
 */
const registry = /** @type {CustomElementRegistry} */ (/** @type {unknown} */ (new CustomElementsRegistry()));

/** The renderings in progress. */
let renderings = 0;

/** What the renderings replaced: the globals of the process, restored when the last one ends. */
/** @type {{ customElements: PropertyDescriptor | undefined; TZ: string | undefined } | undefined} */
let saved;

/**
 * Render the pages with the globals they expect, only while they render: the other code of the process (the plugins,
 * the scripts that run the build) keeps its own. A registry of custom elements when there is none, and dates in UTC,
 * that do not depend on the machine.
 * @template T
 * @param {() => Promise<T>} render
 * @returns {Promise<T>}
 */
export async function withPageGlobals(render) {
    if (renderings++ === 0) {
        saved = {
            customElements: Object.getOwnPropertyDescriptor(globalThis, 'customElements'),
            TZ: process.env.TZ,
        };
        if (globalThis.customElements === undefined) {
            Object.defineProperty(globalThis, 'customElements', {
                configurable: true,
                enumerable: true,
                writable: true,
                value: registry,
            });
        }
        process.env.TZ = 'UTC';
    }
    try {
        return await render();
    } finally {
        if (--renderings === 0 && saved) {
            if (saved.customElements) {
                Object.defineProperty(globalThis, 'customElements', saved.customElements);
            } else {
                Reflect.deleteProperty(globalThis, 'customElements');
            }
            if (saved.TZ === undefined) {
                delete process.env.TZ;
            } else {
                process.env.TZ = saved.TZ;
            }
            saved = undefined;
        }
    }
}
