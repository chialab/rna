import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, createServer, normalizePath, type Plugin } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// The compiled package (`pnpm build`): the pages of the workbench are its files.
import workbench, { APP_DIR, hasProjectDna, type WorkbenchOptions } from '../dist/plugin.js';

const root = fileURLToPath(new URL('./fixture', import.meta.url));

/** The URL of the files of the package in dev, with the base URL of the tests. */
const files = `/docs/@fs/${normalizePath(APP_DIR).replace(/^\//, '')}`;

const plugins = (options: Partial<WorkbenchOptions> = {}): Plugin[] =>
    workbench({
        stories: ['*.stories.js'],
        project: './project.js',
        cem: { sources: ['button-element.js'] },
        config: { title: 'Fixture <3' },
        theme: './theme.css',
        ...options,
    });

describe('build', () => {
    let tmp = '';
    const read = (file: string) => readFile(join(tmp, 'out', file), 'utf8');

    beforeAll(async () => {
        tmp = await mkdtemp(join(tmpdir(), 'workbench-'));
        await build({
            root,
            base: '/docs/',
            configFile: false,
            cacheDir: join(tmp, 'cache'),
            logLevel: 'silent',
            build: { outDir: join(tmp, 'out') },
            plugins: plugins(),
        });
    });

    afterAll(async () => {
        await rm(tmp, { recursive: true, force: true });
    });

    it('emits the shell at the base URL, with the title of the project', async () => {
        const html = await read('index.html');
        expect(html).toContain('<title>Fixture &#60;3</title>');
        expect(html).toContain('<wb-app>');
        expect(html).toMatch(/<script type="module" crossorigin src="\/docs\/assets\/index-[\w-]+\.js">/);
    });

    it('emits the shell at the route of every story, with the title of the story', async () => {
        expect(await read('fixture/button/primary/index.html')).toContain(
            '<title>Primary | Fixture | Fixture &#60;3</title>'
        );
        expect(await read('fixture/button/second-button/index.html')).toContain(
            '<title>Second button | Fixture | Fixture &#60;3</title>'
        );
    });

    it('emits the preview at the path of the workbench', async () => {
        const html = await read('workbench/preview/preview.html');
        expect(html).toContain('<wb-preview></wb-preview>');
        expect(html).toMatch(/src="\/docs\/assets\/preview-[\w-]+\.js"/);
        expect(html).toMatch(/href="\/docs\/assets\/preview-[\w-]+\.css"/);
    });

    it('styles the preview with the theme of the project', async () => {
        const css = (await read('workbench/preview/preview.html')).match(
            /href="\/docs\/(assets\/preview-[\w-]+\.css)"/
        )?.[1];
        expect(await read(css ?? '')).toContain('--fixture-theme:1');
    });

    it('sends the Storybook preview URL to the preview', async () => {
        expect(await read('iframe.html')).toContain(
            `location.replace("./workbench/preview/preview.html" + location.search)`
        );
    });

    it('emits a 404 page', async () => {
        expect(await read('404.html')).toContain(
            '<a href="/docs/" style="color: #18181b">Go to the Fixture &#60;3</a>'
        );
    });

    it('fails when a story has the path of the workbench', async () => {
        await expect(
            build({
                root,
                configFile: false,
                cacheDir: join(tmp, 'cache'),
                logLevel: 'silent',
                build: { outDir: join(tmp, 'clash'), write: false },
                plugins: plugins({ stories: ['clash/*.stories.js'] }),
            })
        ).rejects.toThrow('"workbench-preview--primary" has the same path as the files of the workbench');
    });

    it('needs an absolute base URL', async () => {
        await expect(
            build({
                root,
                base: './',
                configFile: false,
                logLevel: 'silent',
                build: { write: false },
                plugins: plugins(),
            })
        ).rejects.toThrow('The workbench needs an absolute base URL, not "./".');
    });
});

describe('dev', () => {
    let tmp = '';
    let origin = '';
    let close = async () => {};

    beforeAll(async () => {
        tmp = await mkdtemp(join(tmpdir(), 'workbench-'));
        const server = await createServer({
            root,
            base: '/docs/',
            configFile: false,
            cacheDir: join(tmp, 'cache'),
            logLevel: 'silent',
            server: { port: 0, ws: false },
            optimizeDeps: { noDiscovery: true, include: [] },
            plugins: plugins(),
        });
        await server.listen();
        origin = new URL(server.resolvedUrls?.local[0] ?? '').origin;
        close = () => server.close();
    });

    afterAll(async () => {
        await close();
        await rm(tmp, { recursive: true, force: true });
    });

    const page = (path: string) => fetch(`${origin}${path}`, { headers: { accept: 'text/html' }, redirect: 'manual' });

    it('serves the shell at every route, with its script from the package', async () => {
        for (const path of ['/docs/', '/docs/fixture/button/primary/', '/docs/unknown/']) {
            const response = await page(path);
            expect(response.status).toBe(200);
            const html = await response.text();
            expect(html).toContain('<title>Fixture &#60;3</title>');
            const script = html.match(/src="([^"]+\/shell\/main\.js)"/)?.[1];
            expect(script).toBe(`${files}/shell/main.js`);
            expect((await fetch(`${origin}${script}`)).status).toBe(200);
        }
    });

    it('serves the preview at the path of the workbench', async () => {
        const response = await page('/docs/workbench/preview/preview.html?id=fixture-button--primary');
        const html = await response.text();
        expect(html).toContain('<title>Preview</title>');
        expect(html).toContain(`src="${files}/preview/preview.js"`);
    });

    it('sends the routes without the trailing slash to their directory', async () => {
        const response = await page('/docs/fixture/button?args=%7B%7D');
        expect(response.status).toBe(301);
        expect(response.headers.get('location')).toBe('/docs/fixture/button/?args=%7B%7D');
    });

    it('sends the Storybook preview URL to the preview', async () => {
        const response = await page('/docs/iframe.html?id=fixture-button--primary&viewMode=story');
        expect(response.status).toBe(302);
        expect(response.headers.get('location')).toBe(
            '/docs/workbench/preview/preview.html?id=fixture-button--primary&viewMode=story'
        );
    });
});

describe('DNA', () => {
    it('uses the DNA of the project, when it has one', async () => {
        expect(hasProjectDna(root)).toBe(true);
        const server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
            plugins: plugins(),
        });
        try {
            expect(server.config.resolve.dedupe).toContain('@chialab/dna');
            expect(server.config.optimizeDeps.include).toContain('@chialab/dna');
            expect(server.config.optimizeDeps.include).not.toContain('@chialab/workbench > @chialab/dna');
        } finally {
            await server.close();
        }
    });

    it('uses the DNA of the workbench, when the project has none', async () => {
        const tmp = await mkdtemp(join(tmpdir(), 'workbench-'));
        try {
            expect(hasProjectDna(tmp)).toBe(false);
            const server = await createServer({
                root: tmp,
                configFile: false,
                logLevel: 'silent',
                server: { middlewareMode: true, ws: false },
                plugins: plugins({ stories: [] }),
            });
            try {
                expect(server.config.resolve.dedupe).not.toContain('@chialab/dna');
                expect(server.config.optimizeDeps.include).toContain('@chialab/workbench > @chialab/dna');
            } finally {
                await server.close();
            }
        } finally {
            await rm(tmp, { recursive: true, force: true });
        }
    });
});
