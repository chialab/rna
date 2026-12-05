import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import cssModulesPlugin from '@chialab/vite-plugin-css-modules';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { hmrPlugin } from '../lib/index.js';

const fixture = join(dirname(fileURLToPath(import.meta.url)), 'fixture');

/** @type {string} */
let root;
/** @type {import('vite').ViteDevServer} */
let server;
/** @type {import('playwright').Browser} */
let browser;
/** @type {import('playwright').Page} */
let page;
/** @type {string[]} */
const errors = [];

/**
 * Replace text in a fixture file, like an editor would do.
 * @param {string} file
 * @param {string} search
 * @param {string} replace
 */
async function edit(file, search, replace) {
    // the file watcher merges changes to the same file which happen too close together
    await new Promise((resolve) => setTimeout(resolve, 500));
    const path = join(root, file);
    const code = await readFile(path, 'utf-8');
    if (!code.includes(search)) {
        throw new Error(`${search} not found in ${file}`);
    }
    await writeFile(path, code.replace(search, replace));
}

/**
 * Get the text of an element in the page.
 * @param {string} selector
 */
function text(selector) {
    return page.locator(selector).textContent();
}

/**
 * Wait for an element in the page to have the given text.
 * @param {string} selector
 * @param {string} expected
 */
async function waitForText(selector, expected) {
    await page.waitForFunction(
        ([selector, expected]) => document.querySelector(selector)?.textContent === expected,
        [selector, expected],
        { timeout: 10_000 }
    );
}

/**
 * Get a computed style property of an element in the page.
 * @param {string} selector
 * @param {string} property
 */
function computedStyle(selector, property) {
    return page.evaluate(
        ([selector, property]) => {
            const element = /** @type {Element} */ (document.querySelector(selector));
            return getComputedStyle(element).getPropertyValue(property);
        },
        [selector, property]
    );
}

/**
 * Wait for a computed style property of an element in the page.
 * @param {string} selector
 * @param {string} property
 * @param {string} expected
 */
async function waitForStyle(selector, property, expected) {
    await page.waitForFunction(
        ([selector, property, expected]) => {
            const element = document.querySelector(selector);
            return !!element && getComputedStyle(element).getPropertyValue(property) === expected;
        },
        [selector, property, expected],
        { timeout: 10_000 }
    );
}

describe('vite dev server', { timeout: 20_000 }, () => {
    beforeAll(async () => {
        // the fixture is copied inside the package, so that dependencies can be resolved
        root = await mkdtemp(join(dirname(fixture), '.tmp-'));
        await cp(fixture, root, { recursive: true });

        server = await createServer({
            configFile: false,
            root,
            logLevel: 'error',
            server: {
                host: '127.0.0.1',
                port: 0,
            },
            optimizeDeps: {
                noDiscovery: true,
                include: [],
            },
            plugins: [hmrPlugin(), cssModulesPlugin({ checkAttribute: false })],
        });
        await server.listen();

        browser = await chromium.launch();
        page = await browser.newPage();
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
            if (message.type() === 'error') {
                errors.push(message.text());
            }
        });
        await page.goto(/** @type {string} */ (server.resolvedUrls?.local[0]));
        await waitForText('hmr-counter', 'counter v1: 0');
        // a full reload would reset this flag
        await page.evaluate(() => {
            Object.assign(window, { notReloaded: true });
        });
    }, 30_000);

    afterAll(async () => {
        await browser?.close();
        await server?.close();
        if (root) {
            await rm(root, { recursive: true, force: true });
        }
    });

    test('renders the components', async () => {
        expect(await text('hmr-counter')).toBe('counter v1: 0');
        expect(await text('hmr-child')).toBe('child of counter v1: 0');
        expect(await computedStyle('hmr-counter', 'color')).toBe('rgb(255, 0, 0)');

        await page.locator('hmr-counter button').click();
        await page.locator('hmr-child button').click();
        await page.locator('hmr-child button').click();
        expect(await text('hmr-counter')).toBe('counter v1: 1');
        expect(await text('hmr-child')).toBe('child of counter v1: 2');
    });

    test('re-renders the instances when the component changes, keeping their state', async () => {
        await edit('counter.tsx', "return 'counter v1';", "return 'counter v2';");
        await waitForText('hmr-counter', 'counter v2: 1');
        expect(await text('hmr-child')).toBe('child of counter v2: 2');
    });

    test('replaces the listeners', async () => {
        await edit('counter.tsx', 'this.count++;', 'this.count += 10;');
        await page.waitForFunction(() => window.counterEvaluations === 3, undefined, { timeout: 10_000 });
        await page.locator('hmr-counter button').click();
        await waitForText('hmr-counter', 'counter v2: 11');
    });

    test('updates the global styles when the CSS changes', async () => {
        await edit('counter.css', 'rgb(255, 0, 0)', 'rgb(0, 0, 255)');
        await waitForStyle('hmr-counter', 'color', 'rgb(0, 0, 255)');
        expect(await computedStyle('hmr-child', 'color')).toBe('rgb(0, 0, 255)');
        const styles = await page.evaluate(() =>
            Array.from(document.head.querySelectorAll('style'), (style) => style.textContent)
        );
        expect(styles.filter((style) => style?.includes('hmr-child'))).toHaveLength(1);
        expect(await text('hmr-counter')).toBe('counter v2: 11');
    });

    test('updates the global styles when the component changes', async () => {
        await edit('counter.tsx', 'outline-color: rgb(1, 1, 1);', 'outline-color: rgb(2, 2, 2);');
        await waitForStyle('hmr-counter', 'outline-color', 'rgb(2, 2, 2)');
        const styles = await page.evaluate(() =>
            Array.from(document.head.querySelectorAll('style'), (style) => style.textContent)
        );
        expect(styles.filter((style) => style?.includes('outline-color'))).toEqual([
            'hmr-counter { display: block; outline-color: rgb(2, 2, 2); }',
        ]);
        expect(await computedStyle('hmr-counter', 'color')).toBe('rgb(0, 0, 255)');
    });

    test('creates new instances with the latest definition', async () => {
        await page.evaluate(() => {
            document.body.appendChild(document.createElement('hmr-counter')).id = 'created';
        });
        await waitForText('#created', 'counter v2: 0');
        await page.locator('#created button').click();
        await waitForText('#created', 'counter v2: 10');
    });

    test('does not reload the page', async () => {
        expect(await page.evaluate(() => /** @type {any} */ (window).notReloaded)).toBe(true);
        expect(errors).toEqual([]);
    });
});
