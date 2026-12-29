import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, serve } from 'vitepress';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const fixture = fileURLToPath(new URL('./fixture', import.meta.url));

describe('a VitePress site with the CSF stories', { timeout: 60_000 }, () => {
    /** @type {string} */
    let root;
    /** @type {Awaited<ReturnType<typeof serve>> | undefined} */
    let server;
    /** @type {string} */
    let origin;

    beforeAll(async () => {
        // The fixture is copied inside the package, so that the dependencies of the site can be resolved.
        root = await mkdtemp(join(dirname(fixture), '.tmp-'));
        await cp(fixture, root, { recursive: true });
        await build(root);
        server = await serve({ root, port: 0 });
        const address = /** @type {import('node:net').AddressInfo} */ (server.server.address());
        origin = `http://localhost:${address.port}`;
    }, 60_000);

    afterAll(async () => {
        server?.server.close();
        if (root) {
            await rm(root, { recursive: true, force: true });
        }
    });

    /** @param {string} file */
    const output = (file) => readFile(join(root, '.vitepress/dist', file), 'utf-8');

    it('writes a page for every docs page and every story, in the folder of its component', async () => {
        const docs = await output('components/fixture/button/index.html');
        expect(docs).toContain('data-story="fixture-button--primary-action"');
        expect(docs).toContain('href="/components/fixture/button/primary-action.html"');
        // The source of the stories is not in the docs pages; the API of the element is in their HTML, from its markdown.
        expect(docs).not.toContain('&lt;button&gt;Save&lt;/button&gt;');
        expect(docs).not.toContain('language-tsx');
        expect(docs).toMatch(/class="vp-csf-argtypes-markdown"[\s\S]*<strong>Properties<\/strong>[\s\S]*variant/);
        // Not in the outline of the page: the theme replaces the API once it runs.
        expect(docs).not.toMatch(/<h\d[^>]* id="properties"/);
        // A page for every story, in the folder of its component, with its title.
        const story = await output('components/fixture/button/primary-action.html');
        expect(story).not.toContain('class="VPDoc');
        expect(story).toContain('<title>Button / Primary Action');
        expect(story).toContain('Primary Action');
        const pages = await readdir(join(root, '.vitepress/dist/components/fixture/button'));
        expect(pages.filter((name) => name.endsWith('.html')).sort()).toEqual([
            'danger.html',
            'framed.html',
            'hidden.html',
            'index.html',
            'primary-action.html',
            'secondary.html',
            'with-parameters.html',
        ]);
        expect(await readdir(join(root, '.vitepress/dist/components/foundations/colors'))).toContain('index.html');
    });

    it('renders the slots of the layout of the theme', async () => {
        expect(await output('index.html')).toContain('<footer class="site-footer">Footer</footer>');
        expect(await output('components/fixture/button/index.html')).toContain(
            '<footer class="site-footer">Footer</footer>'
        );
    });

    it('links the previous and the next component in the footer of a docs page, not its stories', async () => {
        const html = await output('components/fixture/button/index.html');
        const footer = html.slice(html.indexOf('class="VPDocFooter'));
        expect(footer).toContain('href="/components/foundations/colors/"');
        expect(footer).not.toContain('fixture-button--primary-action');
    });

    it('indexes the docs pages and the stories for the local search', async () => {
        const chunks = await readdir(join(root, '.vitepress/dist/assets/chunks'));
        const file = chunks.find((name) => name.startsWith('@localSearchIndexroot'));
        expect(file).toBeDefined();
        const index = await output(`assets/chunks/${file}`);
        expect(index).toContain('"/components/fixture/button/#button"');
        expect(index).toContain('"title":"Button / Danger"');
        expect(index).toContain('"/components/fixture/button/danger.html#button-danger"');
        expect(index).toContain('["danger",');
        expect(index).not.toContain('fixture-button/hidden');
        // The API of the elements, from the plain markdown, in the sections of the page.
        expect(index).toContain('["variant",');
        // The sources of the stories, as text.
        expect(index).toContain('["save",');
        expect(index).not.toMatch(/fixture-button\/(index\.html)?#(properties|npm)/);
    });

    it('writes the sidebar of the section of the page only, with the badges of its tags', async () => {
        const html = await output('components/fixture/button/index.html');
        const sidebar = html.slice(html.indexOf('class="VPSidebar'));
        expect(sidebar).toContain('href="/components/fixture/button/primary-action.html"');
        expect(sidebar).toContain('<span class="VPBadge warning">Beta</span>');
        expect(sidebar).not.toContain('Foundations');
        expect(sidebar).not.toContain('fixture-button/hidden');
    });

    it('gives vitepress-plugin-llms the markdown of the docs pages, with the sources of the stories', async () => {
        const markdown = await output('components/fixture/button.md');
        expect(markdown).toContain('# Button');
        expect(markdown).toContain('#### Primary Action\n\n```tsx\n<button>Save</button>\n```');
        expect(markdown).toContain('**Properties**');
        expect(markdown).not.toContain('<Story');
        expect(await output('llms.txt')).toContain('[Button](/components/fixture/button.md)');
        await expect(output('components/fixture/button/danger.md')).rejects.toThrow();
        // The site leaves the content for the machines out.
        const html = await output('components/fixture/button/index.html');
        expect(html).not.toContain('llm-only');
        expect(html).not.toContain('&lt;button&gt;Save&lt;/button&gt;');
    });

    it('writes the frame of the stories, with the styles of the stories and without the ones of the site', async () => {
        const preview = await output('__csf/preview.html');
        expect(preview).toContain('<script type="module"');
        expect(preview).toContain('<link rel="stylesheet" href="/__csf/preview.css">');
        const frameStyle = await output('__csf/preview.css');
        expect(frameStyle).toContain('letter-spacing: 3px');
        expect(frameStyle).not.toContain('--vp-c-bg');
        const style = await siteStyle();
        expect(style).not.toContain('vp-csf-preview');
        expect(style).toContain('--fixture-primary');
    });

    it('keeps the styles of the docs of VitePress out of the stories rendered in the page', async () => {
        const style = await siteStyle();
        expect(style).toMatch(/\.vp-doc table:not\(:where\(\.vp-raw,\s*\.vp-raw \*\)\)/);
        expect(style).not.toMatch(/\.vp-doc table\s*\{/);
    });

    /** The stylesheet of the site. */
    async function siteStyle() {
        const index = await output('index.html');
        const href = index.match(/href="\/(assets\/style\.[^"]+\.css)"/)?.[1];
        return href ? output(href) : '';
    }

    describe('in a browser', () => {
        /** @type {import('playwright').Browser | undefined} */
        let browser;

        beforeAll(async () => {
            const { chromium } = await import('playwright');
            browser = await chromium.launch();
        });

        afterAll(() => browser?.close());

        /** @param {string} path */
        const page = async (path) => {
            const tab = await /** @type {import('playwright').Browser} */ (browser).newPage();
            /** @type {string[]} */
            const errors = [];
            tab.on('pageerror', (error) => errors.push(error.message));
            await tab.goto(`${origin}${path}`);
            return { tab, errors };
        };

        it('renders the stories of the docs, inline or in a frame, with a link to their page', async () => {
            const { tab, errors } = await page('/components/fixture/button/index.html');
            const story = tab.locator('[data-story="fixture-button--primary-action"] .vp-csf-canvas-story');
            await story.locator('button').waitFor({ timeout: 10_000 });
            expect(await story.innerHTML()).toBe('<button>Save</button>');
            const framed = tab.frameLocator('[data-story="fixture-button--framed"] iframe');
            await expect(framed.locator('button').textContent({ timeout: 10_000 })).resolves.toBe('Framed');
            await tab.getByRole('link', { name: 'Open Primary Action' }).click();
            await tab.waitForURL('**/components/fixture/button/primary-action.html');
            await tab.frameLocator('.vp-csf-frame > iframe').locator('button').waitFor({ timeout: 10_000 });
            expect(errors).toEqual([]);
        });

        it('leaves the headings of a disclosure out of the outline of the page', async () => {
            const { tab, errors } = await page('/components/fixture/button/index.html');
            await tab.setViewportSize({ width: 1440, height: 900 });
            const outline = tab.locator('.VPDocAsideOutline .outline-link');
            await outline.filter({ hasText: 'Usage' }).waitFor({ timeout: 10_000 });
            const links = await outline.allTextContents();
            expect(links).toContain('Notes');
            expect(links).not.toContain('A disclosed heading');
            await expect(tab.locator('details h2').getAttribute('id')).resolves.toBe('a-disclosed-heading');
            expect(errors).toEqual([]);
        });

        it('shows the API of the elements', async () => {
            const { tab, errors } = await page('/components/fixture/button/index.html');
            await tab.locator('.vp-csf-argtypes').getByText('variant', { exact: true }).waitFor({ timeout: 10_000 });
            const description = tab.locator('.vp-csf-argtypes td', { hasText: 'The variant of the button' });
            await expect(description.innerHTML()).resolves.toBe(
                'The variant of the button: <code>primary</code> or <strong>secondary</strong>, not &lt;b&gt;this&lt;/b&gt;.'
            );
            // The markdown of the API, until it was loaded, is gone.
            expect(await tab.locator('.vp-csf-argtypes-markdown').count()).toBe(0);
            expect(errors).toEqual([]);
        });

        it('shows a story in a frame, with its controls in the address of the page', async () => {
            const { tab, errors } = await page('/components/fixture/button/danger.html');
            const frame = tab.frameLocator('.vp-csf-frame > iframe');
            await expect(frame.locator('button').textContent({ timeout: 10_000 })).resolves.toBe('Delete');
            const control = tab.getByLabel('label', { exact: true });
            await expect(control.inputValue()).resolves.toBe('Delete');
            // The controls the story excludes.
            await expect(tab.getByLabel('variant', { exact: true }).count()).resolves.toBe(0);
            await control.fill('Remove');
            await frame.getByRole('button', { name: 'Remove' }).waitFor({ timeout: 10_000 });
            expect(JSON.parse(new URL(tab.url()).searchParams.get('args') ?? '')).toEqual({ label: 'Remove' });
            expect(new URL(tab.url()).pathname).toBe('/components/fixture/button/danger.html');
            // The source of the story rendered with the args, in a code block of VitePress.
            await tab.locator('.vp-csf-section', { hasText: 'Source' }).locator('summary').click();
            await expect(tab.locator('.vp-csf-source div.language-html code').textContent()).resolves.toBe(
                '<button>Remove</button>'
            );
            // Highlighted by Shiki, with the colors of the light and of the dark theme of VitePress.
            await tab.locator('.vp-csf-source code span[style*="--shiki-dark"]').first().waitFor({ timeout: 10_000 });
            // The frame has the fonts and the variables of VitePress, as its pages, but not the styles of the site.
            await expect(
                frame.locator('body').evaluate((body) => getComputedStyle(body).getPropertyValue('--vp-c-bg'))
            ).resolves.toBe('#fff');
            await expect(
                frame
                    .locator('body')
                    .evaluate(() =>
                        [...document.styleSheets].some((sheet) =>
                            [...sheet.cssRules].some((rule) => rule.cssText.includes('.vp-doc'))
                        )
                    )
            ).resolves.toBe(false);
            expect(errors).toEqual([]);
        });

        it('shows the tools of the configuration, in a panel that collapses', async () => {
            const { tab, errors } = await page('/components/fixture/button/danger.html');
            await tab.frameLocator('.vp-csf-frame > iframe').locator('button').waitFor({ timeout: 10_000 });
            const panel = tab.locator('#vp-csf-panel');
            await expect(panel.getByLabel('Viewport').count()).resolves.toBe(1);
            await expect(panel.getByLabel('Theme').count()).resolves.toBe(1);
            await expect(panel.getByLabel('Motion').count()).resolves.toBe(0);
            const toggle = tab.getByRole('button', { name: 'Tools' });
            await expect(toggle.getAttribute('aria-pressed')).resolves.toBe('true');
            // The button of VitePress, `brand` while the tools are shown.
            await expect(toggle.getAttribute('class')).resolves.toMatch(/\bVPButton\b.*\bbrand\b/);
            // Before the toggle, the link to the preview in a new tab: icons only, named for assistive technologies.
            const header = tab.locator('.vp-csf-story-header');
            await expect(header.getByRole('link', { name: 'Open in a new tab' }).getAttribute('target')).resolves.toBe(
                '_blank'
            );
            await expect(
                header
                    .locator('.vp-csf-story-actions > *')
                    .evaluateAll((items) => items.map((item) => item.getAttribute('aria-label')))
            ).resolves.toEqual(['Open in a new tab', 'Tools']);
            await expect(toggle.textContent()).resolves.toBe('');
            // Square buttons, without the padding of a label: the icons have their room.
            await expect(
                header
                    .locator('.vp-csf-story-actions > *')
                    .evaluateAll((items) =>
                        items.map((item) => [
                            getComputedStyle(item).paddingInline,
                            item.querySelector('svg')?.clientWidth,
                        ])
                    )
            ).resolves.toEqual([
                ['0px', 18],
                ['0px', 18],
            ]);
            await toggle.click();
            await expect(toggle.getAttribute('class')).resolves.toMatch(/\balt\b/);
            await expect(panel.isVisible()).resolves.toBe(false);
            // For every page.
            await tab.reload();
            await expect(toggle.getAttribute('aria-pressed')).resolves.toBe('false');
            await toggle.click();
            await expect(panel.isVisible()).resolves.toBe(true);
            expect(errors).toEqual([]);
        });

        it('checks the accessibility of a story', async () => {
            const { tab, errors } = await page('/components/fixture/button/danger.html');
            await tab.frameLocator('.vp-csf-frame > iframe').locator('button').waitFor({ timeout: 10_000 });
            // Closed by default: its actions are at the end of its content.
            const section = tab.locator('.vp-csf-section', { hasText: 'Accessibility' });
            await section.locator('summary').click();
            await section.getByRole('button', { name: 'Run' }).click();
            await tab.getByText('No violations found.').waitFor({ timeout: 20_000 });
            expect(errors).toEqual([]);
        });

        it('shows the whole sidebar in the browser, in the configured order', async () => {
            const { tab, errors } = await page('/components/fixture/button/index.html');
            const sidebar = tab.locator('.VPSidebar');
            await sidebar.getByText('Foundations').waitFor({ timeout: 10_000 });
            const text = await sidebar.innerText();
            expect(text.indexOf('Foundations')).toBeLessThan(text.indexOf('Fixture'));
            await expect(sidebar.getByRole('link', { name: 'Primary Action' }).count()).resolves.toBe(1);
            expect(errors).toEqual([]);
        });

        it('opens the page of the story of a link of the sidebar, with its component open', async () => {
            const { tab, errors } = await page('/components/fixture/button/danger.html');
            const frame = tab.frameLocator('.vp-csf-frame > iframe');
            await expect(frame.locator('button').textContent({ timeout: 10_000 })).resolves.toBe('Delete');
            const sidebar = tab.locator('.VPSidebar');
            const active = sidebar.locator('.is-active > .item > a');
            await expect(active.getAttribute('href')).resolves.toBe('/components/fixture/button/danger.html');
            await sidebar.getByRole('link', { name: 'Primary Action' }).click();
            await tab.waitForURL('**/components/fixture/button/primary-action.html');
            await frame.getByRole('button', { name: 'Save' }).waitFor({ timeout: 10_000 });
            await expect(active.getAttribute('href')).resolves.toBe('/components/fixture/button/primary-action.html');
            await expect(tab.title()).resolves.toMatch(/^Button \/ Primary Action \|/);
            await tab.goBack();
            await frame.getByRole('button', { name: 'Delete' }).waitFor({ timeout: 10_000 });
            expect(errors).toEqual([]);
        });

        it('gives the text of a story a line height relative to its font size', async () => {
            const { tab } = await page('/__csf/preview.html?id=fixture-button--danger');
            const lineHeights = await tab.evaluate(() =>
                ['16px', '32px'].map((fontSize) => {
                    const title = document.createElement('h1');
                    title.style.fontSize = fontSize;
                    document.body.append(title);
                    const { lineHeight } = getComputedStyle(title);
                    title.remove();
                    return lineHeight;
                })
            );
            expect(lineHeights).toEqual(['24px', '48px']);
            await tab.close();
        });

        it('renders a story with the styles of its modules and of the theme', async () => {
            const { tab, errors } = await page('/__csf/preview.html?id=fixture-button--danger');
            const button = tab.locator('button', { hasText: 'Delete' });
            await button.waitFor({ timeout: 10_000 });
            expect(await button.evaluate((element) => getComputedStyle(element).letterSpacing)).toBe('3px');
            // The theme wins over the defaults of the frame, also in a cascade layer.
            expect(await tab.evaluate(() => getComputedStyle(document.body).fontFamily)).toBe('monospace');
            expect(errors).toEqual([]);
        });

        it('gives the frame the dark class of VitePress with the dark theme', async () => {
            const globals = encodeURIComponent(JSON.stringify({ theme: 'dark' }));
            const { tab, errors } = await page(`/__csf/preview.html?id=fixture-button--danger&globals=${globals}`);
            await tab.locator('button', { hasText: 'Delete' }).waitFor({ timeout: 10_000 });
            expect(await tab.evaluate(() => document.documentElement.className)).toBe('dark');
            expect(await tab.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
            expect(errors).toEqual([]);
        });
    });
});
