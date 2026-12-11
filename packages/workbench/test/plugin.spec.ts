import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, createBuilder, createServer, normalizePath, type Plugin } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// The compiled package (`pnpm build`): the pages of the workbench are its files.
import workbench, { APP_DIR, hasProjectDna, type WorkbenchOptions } from '../dist/plugin.js';

const root = fileURLToPath(new URL('./fixture', import.meta.url));

/** The URL of the files of the package in dev, with the base URL of the tests. */
const files = `/docs/@fs/${normalizePath(APP_DIR).replace(/^\//, '')}`;

/** The blocks of the pages: the compiled ones of the package (a project resolves them from its dependencies). */
const blocks: Plugin = {
    name: 'blocks',
    resolveId: (id) =>
        id === '@chialab/workbench/blocks' ? fileURLToPath(new URL('../dist/docs/blocks.js', import.meta.url)) : null,
};

const plugins = (options: Partial<WorkbenchOptions> = {}): Plugin[] => [
    blocks,
    ...workbench({
        stories: ['*.stories.js'],
        project: './project.js',
        docs: ['*.mdx'],
        cem: { sources: ['button-element.js'] },
        config: {
            title: 'Fixture <3',
            order: ['Home', 'Guide'],
            tags: { internal: { hidden: true } },
        },
        theme: './theme.css',
        export: { site: 'https://example.com', summary: 'The fixture.' },
        ...options,
    }),
];

describe('build', () => {
    let tmp = '';
    const read = (file: string) => readFile(join(tmp, 'out', file), 'utf8');

    beforeAll(async () => {
        tmp = await mkdtemp(join(tmpdir(), 'workbench-'));
        // All the environments, as `vite build` does: the markdown of the docs too.
        const builder = await createBuilder({
            root,
            base: '/docs/',
            configFile: false,
            cacheDir: join(tmp, 'cache'),
            logLevel: 'silent',
            build: { outDir: join(tmp, 'out') },
            plugins: plugins(),
        });
        await builder.buildApp();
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

    it('sends the Storybook preview URL to the preview or to the docs page', async () => {
        expect(await read('iframe.html')).toContain(
            `location.replace((new URLSearchParams(location.search).get('viewMode') === 'docs' ? "./workbench/docs/docs.html" : "./workbench/preview/preview.html") + location.search)`
        );
    });

    it('emits the shell at the route of every docs page, with the title of the page', async () => {
        expect(await read('fixture/button/index.html')).toContain(
            '<title>Button Docs | Fixture | Fixture &#60;3</title>'
        );
        expect(await read('home/index.html')).toContain('<title>Home | Fixture &#60;3</title>');
    });

    it('emits the docs page at the path of the workbench', async () => {
        const html = await read('workbench/docs/docs.html');
        expect(html).toContain('<wb-docs></wb-docs>');
        expect(html).toMatch(/src="\/docs\/assets\/docs-[\w-]+\.js"/);
        expect(await read(html.match(/href="\/docs\/(assets\/docs-[\w-]+\.css)"/)?.[1] ?? '')).toContain(
            '--fixture-theme:1'
        );
    });

    it('compiles the MDX pages with the JSX of DNA', async () => {
        const page = (await readdir(join(tmp, 'out', 'assets'))).find((file) => /^home-[\w-]+\.js$/.test(file));
        const code = await read(`assets/${page}`);
        // DNA 4.8 takes the `className` of the pages as it is.
        expect(code).toMatch(/\bclassName:`note`/);
    });

    it('exports the markdown of every docs page', async () => {
        expect(await read('docs/home--docs.md')).toBe(
            '# Home\n\nThe home page of the fixture, with a [link](https://example.com/) and a note.\n'
        );
        const button = await read('docs/fixture-button--docs.md');
        expect(button).toContain('#### Primary\n\n```tsx\n<fixture-button label="Save"></fixture-button>\n```');
        expect(button).toContain("- **label** `string` (default: `'Save'`) — The label of the button.");
    });

    it('exports llms.txt and llms-full.txt', async () => {
        const llms = await read('llms.txt');
        expect(llms).toContain('# Fixture <3\n\n> The fixture.\n');
        expect(llms).toContain(
            '## Fixture\n\n- [Button](https://example.com/docs/docs/fixture-button--docs.md): A button of the fixture.'
        );
        expect(llms).toContain(
            '## Guide\n\n- [Getting started](https://example.com/docs/docs/guide-getting-started--docs.md)'
        );
        const full = await read('llms-full.txt');
        expect(full).toContain('<!-- Home · https://example.com/docs/docs/home--docs.md -->\n\n# Home');
    });

    it('prerenders the docs pages in the shell, for the clients without JavaScript', async () => {
        const html = await read('fixture/button/index.html');
        expect(html).toContain('<meta name="description" content="A button of the fixture.">');
        expect(html).toContain(
            '<link rel="alternate" type="text/markdown" href="https://example.com/docs/docs/fixture-button--docs.md">'
        );
        expect(html).toMatch(
            /<div class="wb-prerender"><nav aria-label="Pages">[\s\S]*<\/nav><article><h1>Button<\/h1>[\s\S]*<\/article><nav aria-label="On this page">[\s\S]*href="#usage">Usage<\/a>[\s\S]*<\/nav><\/div>\s*<wb-app>/
        );
        // The stories are not docs pages.
        expect(await read('fixture/button/primary/index.html')).not.toContain('wb-prerender');
    });

    it('prerenders the links to the docs pages, as in the sidebar, in the docs pages and in the home page', async () => {
        const html = await read('fixture/button/index.html');
        // In the configured order, a section of a single page with its name as the page; without the hidden pages.
        expect(html).toContain(
            '<nav aria-label="Pages"><ul>' +
                '<li><a href="/docs/home/">Home</a></li>' +
                '<li>Guide<ul><li><a href="/docs/guide/getting-started/">Getting started</a></li></ul></li>' +
                '<li>Fixture<ul><li><a href="/docs/fixture/button/" aria-current="page">Button</a></li></ul></li>' +
                '</ul></nav>'
        );
        expect(html).not.toContain('internal-notes');

        const home = await read('index.html');
        expect(home).toMatch(/<div class="wb-prerender"><nav aria-label="Pages">[\s\S]*<\/nav><\/div>\s*<wb-app>/);
        expect(home).toContain('<a href="/docs/fixture/button/">Button</a>');
        expect(home).not.toContain('aria-current');
        expect(home).toContain('body:has(> wb-app:defined) > .wb-prerender { display: none; }');
    });

    it('prerenders the `$` of the docs pages as they are', async () => {
        const html = await read('guide/getting-started/index.html');
        expect(html).toContain('<meta name="description" content="Prices in $&#38; and $$, as written.">');
        expect(html).toContain('<strong>Prices in $&amp; and $$, as written.</strong>');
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
    let api: Server;

    beforeAll(async () => {
        tmp = await mkdtemp(join(tmpdir(), 'workbench-'));
        await mkdir(join(tmp, 'public'));
        await writeFile(join(tmp, 'public', 'CNAME'), 'example.com');
        api = createHttpServer((request, response) => {
            response.setHeader('Content-Type', 'text/plain');
            response.end(`api ${request.url}`);
        });
        await new Promise<void>((resolve) => api.listen(0, resolve));
        const address = api.address();
        const target = `http://localhost:${typeof address === 'object' ? address?.port : ''}`;
        const server = await createServer({
            root,
            base: '/docs/',
            configFile: false,
            cacheDir: join(tmp, 'cache'),
            publicDir: join(tmp, 'public'),
            logLevel: 'silent',
            server: { port: 0, ws: false, proxy: { '/docs/api': target } },
            optimizeDeps: { noDiscovery: true, include: [] },
            plugins: plugins(),
        });
        await server.listen();
        origin = new URL(server.resolvedUrls?.local[0] ?? '').origin;
        close = () => server.close();
    });

    afterAll(async () => {
        await close();
        api.close();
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

    it('leaves the proxied paths and the public files to Vite', async () => {
        const proxied = await page('/docs/api/items');
        expect(proxied.status).toBe(200);
        expect(await proxied.text()).toBe('api /docs/api/items');
        const file = await page('/docs/CNAME');
        expect(file.status).toBe(200);
        expect(await file.text()).toBe('example.com');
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

    it('sends the Storybook preview URL of a docs page to the docs page', async () => {
        const response = await page('/docs/iframe.html?id=fixture-button--docs&viewMode=docs');
        expect(response.status).toBe(302);
        expect(response.headers.get('location')).toBe(
            '/docs/workbench/docs/docs.html?id=fixture-button--docs&viewMode=docs'
        );
    });

    it('serves the docs page at the path of the workbench', async () => {
        const html = await (await page('/docs/workbench/docs/docs.html?id=fixture-button--docs')).text();
        expect(html).toContain('<wb-docs></wb-docs>');
        expect(html).toContain(`src="${files}/docs/docs.js"`);
    });

    it('compiles the MDX pages with the development JSX of DNA', async () => {
        const code = await (await fetch(`${origin}/docs/home.mdx`)).text();
        expect(code).toContain('jsxDEV as _jsxDEV');
        expect(code).toMatch(/\bclassName:\s*"note"/);
    });

    it('serves the markdown of a docs page and llms.txt', async () => {
        const markdown = await fetch(`${origin}/docs/docs/home--docs.md`);
        expect(markdown.headers.get('content-type')).toBe('text/plain; charset=utf-8');
        expect(await markdown.text()).toContain('# Home');
        expect(await (await fetch(`${origin}/docs/llms.txt`)).text()).toContain(
            '- [Home](https://example.com/docs/docs/home--docs.md)'
        );
        expect((await fetch(`${origin}/docs/docs/unknown--docs.md`)).status).toBe(404);
    });

    it('lets Vite answer the malformed URLs', async () => {
        for (const path of ['/docs/foo%', '/docs/docs/%E0.md', '//[']) {
            for (const accept of ['text/html', '*/*']) {
                const response = await fetch(`${origin}${path}`, {
                    headers: { accept },
                    signal: AbortSignal.timeout(5000),
                });
                expect(response.status).toBeLessThan(500);
            }
        }
    });
});

describe('dependencies', () => {
    it('scans the modules that the pages import through virtual modules, for the dependencies to optimize', async () => {
        const server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
            plugins: plugins({ docsPage: './docs-page.js', mdx: { render: '@chialab/workbench/render' } }),
        });
        try {
            const entries = [server.config.optimizeDeps.entries ?? []].flat();
            expect(entries).toContain(normalizePath(join(root, 'project.js')));
            expect(entries).toContain(normalizePath(join(root, 'docs-page.js')));
            expect(entries).not.toContain(normalizePath(join(root, '@chialab/workbench/render')));
            // The blocks are the modules of the pages, not an optimized copy of them.
            expect(server.config.optimizeDeps.exclude).toContain('@chialab/workbench');
        } finally {
            await server.close();
        }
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
