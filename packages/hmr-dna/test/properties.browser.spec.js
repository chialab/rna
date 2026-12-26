import '@chialab/hmr-dna';
import { Component, define, getProperties } from '@chialab/dna';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createContainer, uniqueName } from './helpers.js';

/**
 * @typedef {HTMLElement & Record<string, any>} AnyElement
 */

describe('properties', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('keeps the property values of existing instances', () => {
        const name = uniqueName();
        define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        label: { type: String, defaultValue: 'default' },
                        count: { type: Number, defaultValue: 0 },
                        items: { type: Array },
                    };
                }

                render() {
                    return `v1 ${this.label} ${this.count}`;
                }
            }
        );

        const element = /** @type {AnyElement} */ (document.createElement(name));
        createContainer().appendChild(element);
        const items = [1, 2];
        element.label = 'changed';
        element.count = 5;
        element.items = items;
        expect(element.textContent).toBe('v1 changed 5');

        define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        label: { type: String, defaultValue: 'default' },
                        count: { type: Number, defaultValue: 0 },
                        items: { type: Array },
                    };
                }

                render() {
                    return `v2 ${this.label} ${this.count}`;
                }
            }
        );

        expect(element.textContent).toBe('v2 changed 5');
        expect(element.label).toBe('changed');
        expect(element.count).toBe(5);
        expect(element.items).toBe(items);

        // properties still trigger updates and reflect attributes
        element.count = 6;
        expect(element.textContent).toBe('v2 changed 6');
        expect(element.getAttribute('count')).toBe('6');
    });

    test('initializes the properties added by the new definition', () => {
        const name = uniqueName();
        define(name, class extends Component {});

        const element = /** @type {AnyElement} */ (document.createElement(name));
        element.setAttribute('from-attribute', 'attribute value');
        createContainer().appendChild(element);

        define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        withDefault: { type: String, defaultValue: 'default value' },
                        withInitializer: { type: Array, initializer: () => ['initialized'] },
                        fromAttribute: { type: String, attribute: 'from-attribute' },
                    };
                }

                render() {
                    return [this.withDefault, this.withInitializer.join(), this.fromAttribute].join('|');
                }
            }
        );

        expect(element.withDefault).toBe('default value');
        expect(element.withInitializer).toEqual(['initialized']);
        expect(element.fromAttribute).toBe('attribute value');
        expect(element.textContent).toBe('default value|initialized|attribute value');
    });

    test('removes the properties dropped by the new definition', () => {
        const name = uniqueName();
        const First = define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        kept: { type: String },
                        dropped: { type: String },
                    };
                }
            }
        );
        expect(Object.keys(getProperties(First.prototype))).toEqual(['kept', 'dropped']);

        const Second = define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        kept: { type: String },
                    };
                }
            }
        );
        expect(Object.keys(getProperties(Second.prototype))).toEqual(['kept']);

        const element = /** @type {AnyElement} */ (document.createElement(name));
        createContainer().appendChild(element);
        expect('dropped' in element).toBe(false);
    });

    test('observes the attributes added by the new definition', async () => {
        const name = uniqueName();
        define(name, class extends Component {});

        const element = /** @type {AnyElement} */ (document.createElement(name));
        createContainer().appendChild(element);

        define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        size: { type: Number, attribute: 'size' },
                    };
                }

                render() {
                    return `size ${this.size}`;
                }
            }
        );

        element.setAttribute('size', '3');
        // the attribute is not observed by the registered constructor: a mutation observer handles it
        await Promise.resolve();
        expect(element.size).toBe(3);
        expect(element.textContent).toBe('size 3');

        const created = /** @type {AnyElement} */ (document.createElement(name));
        createContainer().appendChild(created);
        created.setAttribute('size', '4');
        await Promise.resolve();
        expect(created.size).toBe(4);
    });

    test('replaces the property observers', () => {
        const name = uniqueName();
        const observer = vi.fn();
        define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        value: {
                            type: Number,
                            observe(/** @type {number} */ oldValue, /** @type {number} */ newValue) {
                                observer('v1', oldValue, newValue);
                            },
                        },
                    };
                }
            }
        );

        const existing = /** @type {AnyElement} */ (document.createElement(name));
        createContainer().appendChild(existing);
        existing.value = 1;
        expect(observer).toHaveBeenCalledTimes(1);
        expect(observer).toHaveBeenLastCalledWith('v1', undefined, 1);
        observer.mockClear();

        define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        value: {
                            type: Number,
                            observe(/** @type {number} */ oldValue, /** @type {number} */ newValue) {
                                observer('v2', oldValue, newValue);
                            },
                        },
                    };
                }
            }
        );

        existing.value = 2;
        expect(observer).toHaveBeenCalledTimes(1);
        expect(observer).toHaveBeenLastCalledWith('v2', 1, 2);
        observer.mockClear();

        const created = /** @type {AnyElement} */ (document.createElement(name));
        createContainer().appendChild(created);
        created.value = 3;
        expect(observer).toHaveBeenCalledTimes(1);
        expect(observer).toHaveBeenLastCalledWith('v2', undefined, 3);
    });

    test('keeps the observers inherited from an unchanged superclass', () => {
        const name = uniqueName();
        const spy = vi.fn();
        const properties = {
            value: {
                type: Number,
                /**
                 * @param {number | undefined} oldValue
                 * @param {number} newValue
                 */
                observe(oldValue, newValue) {
                    spy(newValue);
                },
            },
        };
        class Base extends Component {
            // the same declaration, with the same observer, for every definition
            static get properties() {
                return properties;
            }
        }
        define(name, class extends Base {});
        const element = /** @type {any} */ (document.createElement(name));
        createContainer().appendChild(element);

        for (let version = 1; version <= 2; version++) {
            define(name, class extends Base {});
            spy.mockClear();
            element.value = version;
            /** @type {any} */ (document.createElement(name)).value = version;
            expect(spy.mock.calls).toEqual([[version], [version]]);
        }
    });

    test('keeps the observers added at runtime', () => {
        const name = uniqueName();
        define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        value: { type: Number },
                    };
                }
            }
        );

        const element = /** @type {AnyElement} */ (document.createElement(name));
        createContainer().appendChild(element);
        const observer = vi.fn();
        element.observe('value', observer);

        define(
            name,
            class extends Component {
                static get properties() {
                    return {
                        value: { type: Number },
                    };
                }
            }
        );

        element.value = 1;
        expect(observer).toHaveBeenCalledTimes(1);
    });
});
