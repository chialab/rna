import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build, serve } from 'vitepress';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const fixture = fileURLToPath(new URL('./fixture', import.meta.url));

describe('a VitePress site with design tokens', { timeout: 60_000 }, () => {
    /** @type {string} */
    let root;
    /** @type {Awaited<ReturnType<typeof serve>> | undefined} */
    let server;
    /** @type {import('playwright').Browser | undefined} */
    let browser;
    /** @type {string} */
    let url;

    beforeAll(async () => {
        // The fixture is copied inside the package, so that the dependencies of the site can be resolved.
        root = await mkdtemp(join(dirname(fixture), '.tmp-'));
        await cp(fixture, root, { recursive: true });
        await build(root);
        server = await serve({ root, port: 0 });
        const address = /** @type {import('node:net').AddressInfo} */ (server.server.address());
        url = `http://localhost:${address.port}/components/foundations/colors/index.html`;
        browser = await chromium.launch();
    }, 60_000);

    afterAll(async () => {
        await browser?.close();
        server?.server.close();
        if (root) {
            await rm(root, { recursive: true, force: true });
        }
    });

    it('renders the tokens of a docs page of the stories, nested cards included', async () => {
        const html = await readFile(join(root, '.vitepress/dist/components/foundations/colors/index.html'), 'utf-8');
        expect(html).toContain('class="vp-dtcg-grid"');
        expect(html).toContain('--fixture-primary');
        expect(html).toContain('--fixture-text');
        expect(html).toContain('background:#003366');
        expect(html).toContain('theme: dark');
        expect(html).toContain('#000000');
        expect(html).toContain('Use color.brand.');
        expect(html).not.toContain('llm-only');
    });

    const open = async () => {
        const context = await /** @type {import('playwright').Browser} */ (browser).newContext({
            colorScheme: 'light',
            permissions: ['clipboard-read', 'clipboard-write'],
        });
        const tab = await context.newPage();
        await tab.goto(url);
        await tab.locator('.vp-dtcg-token', { hasText: '#036' }).first().waitFor({ timeout: 10_000 });
        return tab;
    };

    it('reads the values again when the appearance or the properties of the page change', async () => {
        const tab = await open();
        const surface = tab.locator('.vp-dtcg-token', { hasText: 'color.surface' });
        await surface.getByText('#ffffff').waitFor();
        await tab.locator('button.VPSwitchAppearance').first().click();
        await surface.getByText('#000000').waitFor();
        await tab.evaluate(() => document.documentElement.style.setProperty('--fixture-primary', '#f00'));
        await tab.getByRole('button', { name: '#f00' }).waitFor();
        await tab.context().close();
    });

    it('shows the contrast of a text color with its swatch, and the pixels of a length', async () => {
        const tab = await open();
        await tab.getByText('Contrast 12.6:1, AAA').waitFor();
        await tab.getByText('= 20px').waitFor();
        await tab.evaluate(() => document.documentElement.style.setProperty('--fixture-text', '#047'));
        await tab.locator('.vp-dtcg-footer').getByText('fails AA').waitFor();
        await tab.context().close();
    });

    it('draws the cards that the browser computes, and moves a sample only when asked', async () => {
        const tab = await open();
        const cardOf = (/** @type {string} */ type) => tab.locator(`.vp-dtcg-token-${type}`);
        await cardOf('gap').getByText('= 8px').waitFor();
        await cardOf('icon').getByText('= 24px').waitFor();
        expect(await cardOf('columns').locator('.vp-dtcg-box').count()).toBe(4);
        expect(await cardOf('easing').locator('.vp-dtcg-curve path').count()).toBe(2);
        const runner = cardOf('duration').locator('.vp-dtcg-runner');
        const animation = () => runner.evaluate((element) => getComputedStyle(element).animationDuration);
        expect(await animation()).toBe('0s');
        await tab.getByRole('button', { name: 'Play --fixture-time' }).click();
        expect(await animation()).toBe('0.25s');
        await tab.context().close();
    });

    it('lists custom properties and crosses text colors with backgrounds', async () => {
        const tab = await open();
        await tab.locator('.vp-dtcg-table').getByRole('button', { name: 'calc(1.25 * 1rem)' }).waitFor();
        await tab.locator('.vp-dtcg-matrix').getByText('12.6:1, AAA').waitFor();
        await tab.context().close();
    });

    it('cites a token in a sentence, with its value on hover and focus until it is dismissed', async () => {
        const tab = await open();
        const inline = tab.locator('.vp-doc p .vp-dtcg-inline').first();
        const value = inline.locator('.vp-dtcg-inline-value');
        const width = () => value.evaluate((element) => element.getBoundingClientRect().width);
        await value.getByText('#036').waitFor({ state: 'attached' });
        expect(await width()).toBe(1);
        await inline.getByRole('button').focus();
        expect(await width()).toBeGreaterThan(1);
        await tab.keyboard.press('Escape');
        expect(await width()).toBe(1);
        expect(await tab.locator('.vp-doc p .vp-dtcg-inline').count()).toBe(2);
        await tab.context().close();
    });

    it('draws a gradient in the table of a group', async () => {
        const tab = await open();
        const preview = tab.locator('.vp-dtcg-table .vp-dtcg-preview-gradient');
        const image = await preview.evaluate((element) => getComputedStyle(element).backgroundImage);
        expect(image).toContain('linear-gradient');
        await tab.context().close();
    });

    it('shows the cards of the grids as tables, nested ones included, and back', async () => {
        const tab = await open();
        const list = tab.getByRole('button', { name: 'List', exact: true });
        await list.click();
        expect(await list.getAttribute('aria-pressed')).toBe('true');
        expect(await tab.locator('.vp-doc .vp-dtcg-token').count()).toBe(0);
        const table = tab.locator('.vp-dtcg-table').first();
        await table.getByRole('button', { name: '--fixture-text', exact: true }).waitFor();
        await table.getByRole('button', { name: 'color.brand', exact: true }).waitFor();
        await tab.getByRole('button', { name: 'Cards', exact: true }).click();
        await tab.locator('.vp-doc .vp-dtcg-token').first().waitFor();
        await tab.context().close();
    });

    it('copies a name and announces it', async () => {
        const tab = await open();
        await tab.getByRole('button', { name: '--fixture-text', exact: true }).first().click();
        await tab.getByRole('status').filter({ hasText: 'Copied' }).waitFor();
        expect(await tab.evaluate(() => navigator.clipboard.readText())).toBe('--fixture-text');
        await tab.context().close();
    });

    it('keeps the foot of a swatch inside the rounded corners of its card', async () => {
        const tab = await open();
        await tab.locator('.vp-dtcg-footer').first().waitFor();
        const gap = await tab
            .locator('.vp-dtcg-token-background')
            .first()
            .evaluate((element) => {
                const rectOf = (/** @type {string} */ part) =>
                    /** @type {Element} */ (element.querySelector(`:scope > .vp-dtcg-${part}`)).getBoundingClientRect();
                return rectOf('footer').top - rectOf('plate').bottom;
            });
        expect(gap).toBe(0);
        const [radius, border, plate, foot] = await tab
            .locator('.vp-dtcg-token-background')
            .first()
            .evaluate((element) => {
                const style = getComputedStyle(element);
                const inner = getComputedStyle(
                    /** @type {Element} */ (element.querySelector(':scope > .vp-dtcg-plate'))
                );
                const last = getComputedStyle(
                    /** @type {Element} */ (element.querySelector(':scope > .vp-dtcg-footer'))
                );
                return [
                    Number.parseFloat(style.borderBottomLeftRadius),
                    Number.parseFloat(style.borderBottomWidth),
                    [inner.borderBottomLeftRadius, inner.borderBottomRightRadius, inner.borderTopLeftRadius],
                    [last.borderBottomLeftRadius, last.borderBottomRightRadius],
                ];
            });
        expect(plate).toEqual(['0px', '0px', '0px']);
        expect(foot).toEqual([`${radius - border}px`, `${radius - border}px`]);
        await tab.context().close();
    });
});
