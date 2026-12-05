import '@chialab/hmr-dna';
import { Component, define, getListeners, getObservers } from '@chialab/dna';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createContainer, uniqueName } from './helpers.js';

/**
 * Define a version of a component which listens to clicks on itself and on its button.
 * @param {string} name
 * @param {string} version
 * @param {import('vitest').Mock} spy
 */
function defineVersion(name, version, spy) {
    return define(
        name,
        class extends Component {
            static get listeners() {
                return {
                    click() {
                        spy(version, 'host');
                    },
                    'click button': {
                        callback() {
                            spy(version, 'button');
                        },
                    },
                };
            }

            render() {
                const button = document.createElement('button');
                button.textContent = version;
                return button;
            }
        }
    );
}

describe('listeners', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('replaces the listeners of existing instances', () => {
        const name = uniqueName();
        const spy = vi.fn();
        defineVersion(name, 'v1', spy);

        const element = document.createElement(name);
        createContainer().appendChild(element);
        element.querySelector('button')?.click();
        expect(spy.mock.calls).toEqual([
            ['v1', 'button'],
            ['v1', 'host'],
        ]);
        spy.mockClear();

        defineVersion(name, 'v2', spy);
        element.querySelector('button')?.click();
        expect(spy.mock.calls).toEqual([
            ['v2', 'button'],
            ['v2', 'host'],
        ]);
    });

    test('does not set up the listeners of previous definitions on new instances', () => {
        const name = uniqueName();
        const spy = vi.fn();
        defineVersion(name, 'v1', spy);
        defineVersion(name, 'v2', spy);
        defineVersion(name, 'v3', spy);

        const element = document.createElement(name);
        createContainer().appendChild(element);
        element.querySelector('button')?.click();
        expect(spy.mock.calls).toEqual([
            ['v3', 'button'],
            ['v3', 'host'],
        ]);
    });

    test('removes the listeners and observers of previous definitions from the registries', () => {
        const name = uniqueName();
        const spy = vi.fn();
        /** @type {import('@chialab/dna').ComponentConstructor | undefined} */
        let Ctor;
        for (let index = 1; index <= 3; index++) {
            Ctor = define(
                name,
                class extends Component {
                    static get properties() {
                        return {
                            value: { type: Number, observe: spy },
                        };
                    }

                    static get listeners() {
                        return {
                            click: spy,
                            focus: spy,
                        };
                    }
                }
            );
        }

        const prototype = /** @type {import('@chialab/dna').ComponentInstance} */ (Ctor?.prototype);
        expect(getListeners(prototype)).toHaveLength(2);
        expect(Object.values(getObservers(prototype)).flat()).toHaveLength(1);
    });

    test('keeps working after many updates', () => {
        const name = uniqueName();
        const spy = vi.fn();
        defineVersion(name, 'v1', spy);
        const existing = document.createElement(name);
        createContainer().appendChild(existing);

        for (let index = 2; index <= 5; index++) {
            defineVersion(name, `v${index}`, spy);
        }
        const created = document.createElement(name);
        createContainer().appendChild(created);

        existing.click();
        created.click();
        expect(spy.mock.calls).toEqual([
            ['v5', 'host'],
            ['v5', 'host'],
        ]);
    });

    test('keeps the listeners added at runtime', () => {
        const name = uniqueName();
        const spy = vi.fn();
        defineVersion(name, 'v1', spy);

        const element = /** @type {import('@chialab/dna').ComponentInstance} */ (document.createElement(name));
        createContainer().appendChild(element);
        const delegated = vi.fn();
        const native = vi.fn();
        element.delegateEventListener('click', 'button', delegated);
        element.addEventListener('click', native);

        defineVersion(name, 'v2', spy);
        element.querySelector('button')?.click();
        expect(delegated).toHaveBeenCalledTimes(1);
        expect(native).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledTimes(2);
    });

    test('keeps listeners inherited from an unchanged superclass', () => {
        const name = uniqueName();
        const spy = vi.fn();
        class Base extends Component {
            static get listeners() {
                return {
                    click: () => {
                        spy('base');
                    },
                };
            }
        }

        define(name, class extends Base {});
        const existing = document.createElement(name);
        createContainer().appendChild(existing);
        define(name, class extends Base {});
        const created = document.createElement(name);
        createContainer().appendChild(created);

        existing.click();
        expect(spy).toHaveBeenCalledTimes(1);
        spy.mockClear();
        created.click();
        expect(spy).toHaveBeenCalledTimes(1);
    });
});
