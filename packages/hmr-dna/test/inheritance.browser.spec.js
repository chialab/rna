import '@chialab/hmr-dna';
import { Component, define } from '@chialab/dna';
import { afterEach, describe, expect, test } from 'vitest';
import { createContainer, headStyles, uniqueName } from './helpers.js';

describe('inheritance', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('updates the components which extend an updated component', () => {
        const baseName = uniqueName('hmr-base');
        const childName = uniqueName('hmr-child');
        const Base = define(
            baseName,
            class extends Component {
                label() {
                    return 'base v1';
                }

                render() {
                    return this.label();
                }
            }
        );
        define(
            childName,
            class extends Base {
                label() {
                    return `child of ${super.label()}`;
                }
            }
        );

        const base = document.createElement(baseName);
        const child = document.createElement(childName);
        createContainer().append(base, child);
        expect(child.textContent).toBe('child of base v1');

        define(
            baseName,
            class extends Component {
                label() {
                    return 'base v2';
                }

                render() {
                    return `[${this.label()}]`;
                }
            }
        );

        expect(base.textContent).toBe('[base v2]');
        expect(child.textContent).toBe('[child of base v2]');

        const created = document.createElement(childName);
        createContainer().appendChild(created);
        expect(created.textContent).toBe('[child of base v2]');
        expect(created.is).toBe(childName);
    });

    test('updates a component which extends another component', () => {
        const baseName = uniqueName('hmr-base');
        const childName = uniqueName('hmr-child');
        const Base = define(
            baseName,
            class extends Component {
                render() {
                    return 'base';
                }
            }
        );
        define(childName, class extends Base {});

        const child = document.createElement(childName);
        createContainer().appendChild(child);
        expect(child.textContent).toBe('base');

        define(
            childName,
            class extends Base {
                render() {
                    return 'child v2';
                }
            }
        );
        expect(child.textContent).toBe('child v2');

        const base = document.createElement(baseName);
        createContainer().appendChild(base);
        expect(base.textContent).toBe('base');
    });

    test('updates inherited global styles', () => {
        const baseName = uniqueName('hmr-base');
        const childName = uniqueName('hmr-child');
        const v1 = `.${baseName} { color: rgb(255, 0, 0); }`;
        const v2 = `.${baseName} { color: rgb(0, 0, 255); }`;
        const Base = define(
            baseName,
            class extends Component {
                static globalStyles = v1;
            }
        );
        define(childName, class extends Base {});

        define(
            baseName,
            class extends Component {
                static globalStyles = v2;
            }
        );

        expect(headStyles()).not.toContain(v1);
        expect(headStyles()).toContain(v2);
    });
});
