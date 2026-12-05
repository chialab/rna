/**
 * @import { ComponentConstructor } from '@chialab/dna'
 */

/**
 * The `<style>` elements DNA created for the global styles of a stylesheet.
 * @type {WeakMap<CSSStyleSheet, Set<HTMLStyleElement>>}
 */
const sheetStyles = new WeakMap();

/**
 * Serialize a stylesheet the same way DNA does.
 * @param {CSSStyleSheet} sheet The stylesheet.
 * @returns {string} The CSS text.
 */
function serialize(sheet) {
    return Array.from(sheet.cssRules ?? [])
        .map((rule) => rule.cssText)
        .join('\n');
}

/**
 * Get the `<style>` elements DNA created for the global styles of a component definition,
 * and remember the ones created for stylesheets, to keep them in sync.
 * @param {ComponentConstructor} ctr The component constructor.
 * @returns {Set<HTMLStyleElement>} The style elements.
 */
export function collectStyles(ctr) {
    const styles = ctr.adoptedStyles ?? [];
    const globalStyles = ctr.globalStyles;
    const entries = globalStyles ? (Array.isArray(globalStyles) ? globalStyles : [globalStyles]) : [];
    // DNA creates a style element for each entry, in the same order
    if (entries.length === styles.length) {
        entries.forEach((entry, index) => {
            if (typeof entry !== 'string') {
                const set = sheetStyles.get(entry) ?? new Set();
                set.add(styles[index]);
                sheetStyles.set(entry, set);
            }
        });
    }

    return new Set(styles);
}

/**
 * Remove the style elements which are no longer used by any component.
 * @param {Iterable<HTMLStyleElement>} candidates The style elements which may be unused.
 * @param {Iterable<Set<HTMLStyleElement>>} used The style elements used by each component.
 */
export function removeUnusedStyles(candidates, used) {
    const inUse = new Set();
    for (const set of used) {
        for (const style of set) {
            inUse.add(style);
        }
    }
    for (const style of candidates) {
        if (!inUse.has(style)) {
            style.remove();
        }
    }
}

/**
 * Update the style elements created for a stylesheet with its current rules.
 * @param {CSSStyleSheet} sheet The stylesheet.
 */
function refreshSheet(sheet) {
    const styles = sheetStyles.get(sheet);
    if (!styles) {
        return;
    }
    const text = serialize(sheet);
    for (const style of styles) {
        if (style.textContent !== text) {
            style.textContent = text;
        }
    }
}

/**
 * Keep the `<style>` elements created by DNA in sync with the stylesheets used as global styles.
 * DNA copies the rules of a stylesheet into a `<style>` element when the component is defined: when the stylesheet
 * changes later, for example when a CSS module is hot replaced with `replaceSync`, the element must be updated.
 */
export function watchStyleSheets() {
    if (typeof CSSStyleSheet === 'undefined') {
        return;
    }

    const prototype = CSSStyleSheet.prototype;
    for (const method of /** @type {const} */ (['replaceSync', 'insertRule', 'deleteRule'])) {
        const original = /** @type {(this: CSSStyleSheet, ...args: unknown[]) => unknown} */ (prototype[method]);
        if (typeof original !== 'function') {
            continue;
        }
        Object.defineProperty(prototype, method, {
            configurable: true,
            writable: true,
            value: /** @this {CSSStyleSheet} */ function (/** @type {unknown[]} */ ...args) {
                const result = original.apply(this, args);
                refreshSheet(this);
                return result;
            },
        });
    }

    const replace = prototype.replace;
    if (typeof replace === 'function') {
        Object.defineProperty(prototype, 'replace', {
            configurable: true,
            writable: true,
            value: /** @this {CSSStyleSheet} */ async function (/** @type {string} */ text) {
                const result = await replace.call(this, text);
                refreshSheet(this);
                return result;
            },
        });
    }
}
