import '@chialab/hmr-dna';
import { Component, define } from '@chialab/dna';
import { afterEach, describe, expect, test } from 'vitest';
import { createContainer, headStyles, uniqueName } from './helpers.js';

/**
 * Count the head style elements with the given text.
 * @param {string} text
 */
function countStyles(text) {
    return headStyles().filter((style) => style === text).length;
}

/**
 * Create a stylesheet.
 * @param {string} text
 */
function createSheet(text) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    return sheet;
}

describe('global styles', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('replaces string global styles', () => {
        const name = uniqueName();
        const v1 = `${name} { color: rgb(255, 0, 0); }`;
        const v2 = `${name} { color: rgb(0, 0, 255); }`;
        define(
            name,
            class extends Component {
                static globalStyles = v1;
            }
        );

        const element = document.createElement(name);
        createContainer().appendChild(element);
        expect(countStyles(v1)).toBe(1);
        expect(getComputedStyle(element).color).toBe('rgb(255, 0, 0)');

        define(
            name,
            class extends Component {
                static globalStyles = v2;
            }
        );

        expect(countStyles(v1)).toBe(0);
        expect(countStyles(v2)).toBe(1);
        expect(getComputedStyle(element).color).toBe('rgb(0, 0, 255)');
    });

    test('replaces stylesheet global styles', () => {
        const name = uniqueName();
        define(
            name,
            class extends Component {
                static globalStyles = [createSheet(`${name} { color: rgb(255, 0, 0); }`)];
            }
        );

        const element = document.createElement(name);
        createContainer().appendChild(element);
        expect(getComputedStyle(element).color).toBe('rgb(255, 0, 0)');

        define(
            name,
            class extends Component {
                static globalStyles = [createSheet(`${name} { color: rgb(0, 128, 0); }`)];
            }
        );

        expect(getComputedStyle(element).color).toBe('rgb(0, 128, 0)');
        expect(headStyles().filter((style) => style.startsWith(`${name} `))).toHaveLength(1);
    });

    test('keeps the global styles which did not change', () => {
        const name = uniqueName();
        const shared = `${name} { display: block; }`;
        const v1 = `${name} { color: rgb(255, 0, 0); }`;
        const v2 = `${name} { color: rgb(0, 0, 255); }`;
        define(
            name,
            class extends Component {
                static globalStyles = [shared, v1];
            }
        );
        const style = Array.from(document.head.querySelectorAll('style')).find((style) => style.textContent === shared);

        define(
            name,
            class extends Component {
                static globalStyles = [shared, v2];
            }
        );

        expect(countStyles(shared)).toBe(1);
        expect(style?.isConnected).toBe(true);
        expect(countStyles(v1)).toBe(0);
        expect(countStyles(v2)).toBe(1);
    });

    test('keeps the global styles shared with other components', () => {
        const first = uniqueName();
        const second = uniqueName();
        const shared = `.shared-${first} { display: block; }`;
        define(
            first,
            class extends Component {
                static globalStyles = shared;
            }
        );
        define(
            second,
            class extends Component {
                static globalStyles = shared;
            }
        );

        define(
            first,
            class extends Component {
                static globalStyles = `${first} { display: flex; }`;
            }
        );

        expect(countStyles(shared)).toBe(1);
    });

    test('removes the global styles dropped by the new definition', () => {
        const name = uniqueName();
        const v1 = `${name} { color: rgb(255, 0, 0); }`;
        define(
            name,
            class extends Component {
                static globalStyles = v1;
            }
        );
        define(name, class extends Component {});

        expect(countStyles(v1)).toBe(0);
    });

    test('restores the global styles of a previous definition', () => {
        const name = uniqueName();
        const v1 = `${name} { color: rgb(255, 0, 0); }`;
        const v2 = `${name} { color: rgb(0, 0, 255); }`;
        for (const globalStyles of [v1, v2, v1]) {
            define(
                name,
                class extends Component {
                    static globalStyles = globalStyles;
                }
            );
        }

        expect(countStyles(v1)).toBe(1);
        expect(countStyles(v2)).toBe(0);
    });

    test('updates the global styles when a stylesheet changes', async () => {
        const name = uniqueName();
        const sheet = createSheet(`${name} { color: rgb(255, 0, 0); }`);
        define(
            name,
            class extends Component {
                static globalStyles = [sheet];
            }
        );

        const element = document.createElement(name);
        createContainer().appendChild(element);
        expect(getComputedStyle(element).color).toBe('rgb(255, 0, 0)');

        // this is what CSS modules do on hot updates
        sheet.replaceSync(`${name} { color: rgb(0, 0, 255); }`);
        expect(getComputedStyle(element).color).toBe('rgb(0, 0, 255)');

        await sheet.replace(`${name} { color: rgb(0, 128, 0); }`);
        expect(getComputedStyle(element).color).toBe('rgb(0, 128, 0)');

        sheet.insertRule(`${name} { background-color: rgb(0, 0, 0); }`, sheet.cssRules.length);
        expect(getComputedStyle(element).backgroundColor).toBe('rgb(0, 0, 0)');

        sheet.deleteRule(sheet.cssRules.length - 1);
        expect(getComputedStyle(element).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    });

    test('updates only the style element of the changed stylesheet', () => {
        const first = uniqueName();
        const second = uniqueName();
        const text = `.same-text-${first} { color: rgb(255, 0, 0); }`;
        const firstSheet = createSheet(text);
        const secondSheet = createSheet(text);
        define(
            first,
            class extends Component {
                static globalStyles = [firstSheet];
            }
        );
        define(
            second,
            class extends Component {
                static globalStyles = [secondSheet];
            }
        );
        expect(countStyles(text)).toBe(2);

        const updated = `.same-text-${first} { color: rgb(0, 0, 255); }`;
        secondSheet.replaceSync(updated);
        expect(countStyles(text)).toBe(1);
        expect(countStyles(updated)).toBe(1);
        expect(customElements.get(second)?.adoptedStyles?.[0].textContent).toBe(updated);
    });

    test('ignores changes to stylesheets which are not global styles', () => {
        const before = headStyles();
        const sheet = createSheet('.unused { color: red; }');
        sheet.replaceSync('.unused { color: blue; }');
        expect(headStyles()).toEqual(before);
    });
});
