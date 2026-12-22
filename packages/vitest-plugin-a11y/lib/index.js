/// <reference types="vitest/config" />
/// <reference types="@vitest/browser-playwright" />
import { readTree } from './tree.js';

/**
 * @typedef {import('vite').Plugin} Plugin
 * @typedef {import('./types.js').AccessibilityNode} AccessibilityNode
 * @typedef {import('./types.js').CriterionMeta} CriterionMeta
 * @typedef {import('./types.js').SuccessCriterion} SuccessCriterion
 */

/**
 * @typedef {Object} PluginOptions
 * @property {boolean} [criteria=true] - Run the criteria. With `false` they are skipped: use it for a project that runs the same files for something else, such as the recordings of a real screen reader.
 */

/**
 * The page of a browser command.
 * @param {import('vitest/node').BrowserCommandContext} context
 * @returns {import('playwright').Page}
 */
function getPage(context) {
    if (context.provider.name !== 'playwright') {
        throw new Error('@chialab/vitest-plugin-a11y needs the Playwright provider.');
    }
    return context.page;
}

/**
 * Creates a Vite plugin to test the accessibility criteria of a page in the browser tests of Vitest, with
 * `@chialab/vitest-plugin-a11y/client`.
 * @param {PluginOptions} [options] - Plugin configuration options
 * @returns {Plugin} Vite plugin
 */
export default function a11yPlugin({ criteria = true } = {}) {
    return {
        name: 'vitest-plugin-a11y',
        apply: (_config, { mode }) => mode === 'test',
        config(config) {
            config.optimizeDeps ??= {};
            config.optimizeDeps.include ??= [];
            config.optimizeDeps.include.push('@chialab/vitest-plugin-a11y/client');

            config.test ??= {};
            config.test.provide = { ...config.test.provide, a11y: { criteria } };
            config.test.browser ??= {};
            config.test.browser.commands ??= {};
            config.test.browser.commands._a11yTree = (context) => readTree(getPage(context));
            // The keyboard of Playwright sends trusted events, so that the browser does what it does for a user: it
            // moves the focus, changes the native fields, scrolls.
            config.test.browser.commands._a11yPress = (context, key) => getPage(context).keyboard.press(key);
            config.test.browser.commands._a11yResetPointer = (context) => getPage(context).mouse.move(-1, -1);

            return config;
        },
    };
}
