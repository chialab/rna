import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { chromium } from 'playwright';
import { createBuilder } from 'vite';
import { build, serve } from 'vitepress';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import markdownPlugin, { MARKDOWN_ENVIRONMENT } from '../lib/index.js';

const fixture = fileURLToPath(new URL('./fixture', import.meta.url));

/**
 * A VitePress site of the docs of the stories: a build of the markdown environment writes the pages in the source
 * folder of the site, with the blocks of the site (`<Story of="…" />`), then VitePress builds the site, where the
 * plugin of the stories mounts them live.
 */
describe('a VitePress site', { timeout: 60_000 }, () => {
    /** @type {string} */
    let root;
    /** @type {Awaited<ReturnType<typeof serve>> | undefined} */
    let server;
    /** @type {import('playwright').Browser | undefined} */
    let browser;
    /** @type {string} */
    let markdown;
    /** @type {string} */
    let url;

    beforeAll(async () => {
        // The fixture is copied inside the package, so that the dependencies of the site can be resolved.
        root = await mkdtemp(join(dirname(fixture), '.tmp-'));
        await cp(fixture, root, { recursive: true });

        // The markdown of the pages, without the analysis of the elements (no `@chialab/vite-plugin-cem`).
        const plugin = markdownPlugin({
            input: { button: 'button.mdx' },
            outDir: 'docs',
            blocks: ['fixture/blocks'],
            components: './vitepress-blocks.js',
        });
        const builder = await createBuilder({
            root,
            configFile: false,
            cacheDir: join(root, 'node_modules/.vite'),
            plugins: [...plugin.plugins, csfPlugin({ stories: ['*.stories.js'], project: './project.js' })],
            publicDir: false,
            logLevel: 'silent',
        });
        await builder.build(
            /** @type {import('vite').BuildEnvironment} */ (builder.environments[MARKDOWN_ENVIRONMENT])
        );
        markdown = await readFile(join(root, 'docs/button.md'), 'utf-8');

        // The site, with `.vitepress/config.js` of the fixture.
        await build(root);
        server = await serve({ root, port: 0 });
        const address = /** @type {import('node:net').AddressInfo} */ (server.server.address());
        url = `http://localhost:${address.port}/button.html`;

        browser = await chromium.launch();
    }, 60_000);

    afterAll(async () => {
        await browser?.close();
        server?.server.close();
        if (root) {
            await rm(root, { recursive: true, force: true });
        }
    });

    it('writes the pages with the blocks of the site', () => {
        expect(markdown).toContain('title: Button');
        expect(markdown).toContain('<Story of="fixture-button--primary-action" />');
        expect(markdown).toContain('```html [Primary Action]\n<button>Save</button>\n```');
        expect(markdown).toContain('::: code-group');
        // Without the analysis of the elements, no API.
        expect(markdown).not.toContain('Element:');
    });

    it('mounts the stories of the pages in the site', async () => {
        const page = await /** @type {import('playwright').Browser} */ (browser).newPage();
        /** @type {string[]} */
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(url);
        const story = page.locator('[data-story="fixture-button--primary-action"]');
        await story.locator('button').waitFor({ timeout: 10_000 });
        expect(await story.innerHTML()).toBe('<button>Save</button>');
        // The story with a decorator and the parameters, composed like in the markdown.
        expect(await page.locator('[data-story="fixture-button--with-parameters"]').innerHTML()).toBe(
            '<div><button>Parameter</button></div>'
        );
        // The source written by the markdown, next to the story.
        expect(await page.locator('pre').first().textContent()).toContain('<button>Save</button>');
        expect(errors).toEqual([]);
    });
});
