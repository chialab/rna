import { HOT_UPDATE_EVENT } from '@chialab/hmr-dna';

let count = 0;

/**
 * Generate a unique custom element name.
 * @param {string} [prefix]
 */
export function uniqueName(prefix = 'hmr-test') {
    return `${prefix}-${++count}`;
}

/**
 * Create a container attached to the document.
 * @returns {HTMLElement}
 */
export function createContainer() {
    const container = document.createElement('div');
    document.body.appendChild(container);
    return container;
}

/**
 * Collect the hot update events dispatched while running a function.
 * @param {() => void} fn
 * @returns {CustomEvent[]}
 */
export function collectUpdates(fn) {
    /** @type {CustomEvent[]} */
    const events = [];
    /** @param {Event} event */
    const listener = (event) => {
        events.push(/** @type {CustomEvent} */ (event));
    };
    document.addEventListener(HOT_UPDATE_EVENT, listener);
    try {
        fn();
    } finally {
        document.removeEventListener(HOT_UPDATE_EVENT, listener);
    }
    return events;
}

/**
 * Get the text of the global style elements in the document head.
 * @returns {string[]}
 */
export function headStyles() {
    return Array.from(document.head.querySelectorAll('style'), (style) => style.textContent ?? '');
}
