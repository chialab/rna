import '@chialab/hmr-dna';
import { Component, define, HTML, isComponentConstructor } from '@chialab/dna';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { collectUpdates, createContainer, uniqueName } from './helpers.js';

describe('definition', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('defines a component the first time', () => {
        const name = uniqueName();
        const Ctor = define(
            name,
            class extends Component {
                render() {
                    return 'v1';
                }
            }
        );

        expect(customElements.get(name)).toBe(Ctor);
        expect(isComponentConstructor(Ctor)).toBe(true);

        const container = createContainer();
        const element = document.createElement(name);
        container.appendChild(element);
        expect(element).toBeInstanceOf(Ctor);
        expect(element.textContent).toBe('v1');

        const created = new Ctor();
        container.appendChild(created);
        expect(created.textContent).toBe('v1');
        expect(created.is).toBe(name);
    });

    test('defines a component twice without errors', () => {
        const name = uniqueName();
        const First = define(name, class extends Component {});
        expect(() => define(name, class extends Component {})).not.toThrow();
        expect(customElements.get(name)).toBe(First);
    });

    test('ignores the definition of the same constructor', () => {
        const name = uniqueName();
        const Ctor = define(name, class extends Component {});
        const events = collectUpdates(() => customElements.define(name, Ctor));
        expect(events).toHaveLength(0);
    });

    test('re-renders the connected instances with the new definition', () => {
        const name = uniqueName();
        define(
            name,
            class extends Component {
                render() {
                    return 'v1';
                }
            }
        );

        const container = createContainer();
        const first = document.createElement(name);
        const second = document.createElement(name);
        container.append(first, second);
        expect(first.textContent).toBe('v1');

        define(
            name,
            class extends Component {
                render() {
                    return 'v2';
                }
            }
        );

        expect(first.textContent).toBe('v2');
        expect(second.textContent).toBe('v2');
    });

    test('updates disconnected instances, which render the new definition once connected', () => {
        const name = uniqueName();
        define(
            name,
            class extends Component {
                render() {
                    return 'v1';
                }
            }
        );

        const element = document.createElement(name);
        define(
            name,
            class extends Component {
                render() {
                    return 'v2';
                }
            }
        );

        createContainer().appendChild(element);
        expect(element.textContent).toBe('v2');
    });

    test('creates new instances with the latest definition', () => {
        const name = uniqueName();
        const First = define(
            name,
            class extends Component {
                render() {
                    return 'v1';
                }
            }
        );
        const Second = define(
            name,
            class extends Component {
                label = 'field v2';

                render() {
                    return this.label;
                }
            }
        );

        const container = createContainer();
        const fromDocument = document.createElement(name);
        const fromFirst = new First();
        const fromSecond = new Second();
        container.append(fromDocument, fromFirst, fromSecond);

        for (const element of [fromDocument, fromFirst, fromSecond]) {
            expect(element.textContent).toBe('field v2');
            expect(element).toBeInstanceOf(First);
            expect(element).toBeInstanceOf(Second);
            expect(element.is).toBe(name);
        }
    });

    test('upgrades elements in the document with the latest definition', () => {
        const name = uniqueName();
        define(
            name,
            class extends Component {
                render() {
                    return 'v1';
                }
            }
        );
        define(
            name,
            class extends Component {
                render() {
                    return 'v2';
                }
            }
        );

        const container = createContainer();
        container.innerHTML = `<${name}></${name}>`;
        expect(container.firstElementChild?.textContent).toBe('v2');
    });

    test('updates methods and class fields of existing instances', () => {
        const name = uniqueName();
        define(
            name,
            class extends Component {
                greet() {
                    return 'hello v1';
                }
            }
        );

        const element = /** @type {HTMLElement & { greet(): string; suffix?: string }} */ (
            document.createElement(name)
        );
        createContainer().appendChild(element);
        expect(element.greet()).toBe('hello v1');

        define(
            name,
            class extends Component {
                suffix = '!';

                greet() {
                    return `hello v2${this.suffix}`;
                }
            }
        );

        expect(element.greet()).toBe('hello v2!');
    });

    test('runs the lifecycle callbacks of the latest definition', () => {
        const name = uniqueName();
        const connected = vi.fn();
        define(
            name,
            class extends Component {
                connectedCallback() {
                    super.connectedCallback();
                    connected('v1');
                }
            }
        );

        const element = document.createElement(name);
        const container = createContainer();
        container.appendChild(element);
        expect(connected).toHaveBeenLastCalledWith('v1');

        define(
            name,
            class extends Component {
                connectedCallback() {
                    super.connectedCallback();
                    connected('v2');
                }

                render() {
                    return 'v2';
                }
            }
        );

        element.remove();
        container.appendChild(element);
        expect(connected).toHaveBeenLastCalledWith('v2');
        expect(element.textContent).toBe('v2');
    });

    test('supports multiple updates', () => {
        const name = uniqueName();
        const element = document.createElement(name);
        createContainer().appendChild(element);
        for (let version = 1; version <= 5; version++) {
            define(
                name,
                class extends Component {
                    render() {
                        return `v${version}`;
                    }
                }
            );
            expect(element.textContent).toBe(`v${version}`);
        }
    });

    test('supports customized built-in elements', () => {
        const name = uniqueName();
        define(
            name,
            class extends HTML.Button {
                render() {
                    return 'v1';
                }
            },
            { extends: 'button' }
        );

        const element = document.createElement('button', { is: name });
        createContainer().appendChild(element);
        expect(element.textContent).toBe('v1');

        define(
            name,
            class extends HTML.Button {
                render() {
                    return 'v2';
                }
            },
            { extends: 'button' }
        );

        expect(element.textContent).toBe('v2');
        expect(document.createElement('button', { is: name }).textContent).toBe('');
        const created = document.createElement('button', { is: name });
        createContainer().appendChild(created);
        expect(created.textContent).toBe('v2');
    });

    test('dispatches an event after the update', () => {
        const name = uniqueName();
        define(name, class extends Component {});
        const element = document.createElement(name);
        createContainer().appendChild(element);

        const events = collectUpdates(() => define(name, class extends Component {}));
        expect(events).toHaveLength(1);
        expect(events[0].detail.name).toBe(name);
        expect(events[0].detail.instances).toEqual([element]);
    });

    test('defines plain custom elements with the native method', () => {
        const name = uniqueName();
        class Plain extends HTMLElement {}
        customElements.define(name, Plain);
        expect(customElements.get(name)).toBe(Plain);
        expect(() => customElements.define(name, class extends HTMLElement {})).toThrow();
    });
});
