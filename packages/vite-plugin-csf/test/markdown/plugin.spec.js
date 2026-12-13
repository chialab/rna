import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import cemPlugin from '@chialab/vite-plugin-cem';
import { createBuilder, createServer, normalizePath } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import markdownPlugin, {
    createPageRenderer,
    MARKDOWN_ENVIRONMENT,
    renderPages,
    renderPageVariants,
} from '../../lib/markdown/index.js';
import csfPlugin from '../../lib/plugin.js';

const fixture = fileURLToPath(new URL('../fixture/markdown', import.meta.url));

/** The stories of the fixture, with its project annotations: the adapter writes the source of the stories. */
const csf = () => csfPlugin({ project: './project.js' });

/** The analysis of the element of the fixture. */
const cem = () => cemPlugin({ sources: ['button-element.js'], fileName: false });

/**
 * Build the fixture page with the given options of the plugin, and read its markdown.
 * @param {Partial<import('../../lib/markdown/index.js').MarkdownOptions>} [options]
 * @param {import('vite').Plugin[]} [plugins] The other plugins of the config.
 * @returns {Promise<string>}
 */
async function build(options = {}, plugins = [csf()], page = 'button') {
    const tmp = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
    try {
        const plugin = markdownPlugin({
            input: { [page]: `${page}.mdx` },
            blocks: ['fixture/blocks'],
            ...options,
        });
        const builder = await createBuilder({
            root: fixture,
            configFile: false,
            // The bundle of the pages: its external modules are imported by their absolute file URLs.
            cacheDir: join(tmp, 'cache'),
            plugins: [...plugin.plugins, ...plugins],
            publicDir: false,
            logLevel: 'silent',
        });
        await builder.build(
            /** @type {import('vite').BuildEnvironment} */ (builder.environments[MARKDOWN_ENVIRONMENT])
        );
        const [markdown] = await plugin.api.render([join(fixture, `${page}.mdx`)]);
        return String(markdown);
    } finally {
        await rm(tmp, { recursive: true, force: true });
    }
}

describe('markdown of the MDX docs', async () => {
    const markdown = await build();

    it('renders the page', () => {
        expect(markdown).toContain('title: Button');
        expect(markdown).toContain('# Button');
    });

    it('writes the source of a story with the adapter of the project', () => {
        expect(markdown).toContain('<button>Save</button>');
    });

    it('writes the name of a story, or the name of its export, as a heading before its source', () => {
        expect(markdown).toContain('#### Primary Action\n\n```tsx\n<button>Save</button>\n```');
        expect(markdown).toContain('#### Second button\n\n```tsx\n<button>Cancel</button>\n```');
    });

    it('renders a story without a render with the one of its meta', () => {
        expect(markdown).toContain('#### Danger\n\n```tsx\n<button>Delete</button>\n```');
    });

    it('composes the story: its render reads the parameters, its decorators apply', () => {
        expect(markdown).toContain('#### With Parameters\n\n```tsx\n<div><button>Parameter</button></div>\n```');
    });

    it('writes a source with a code fence in a longer fence', () => {
        expect(markdown).toContain('#### Markdown\n\n````tsx\n```js\nconsole.log(1);\n```\n````');
    });

    it('writes a code group as a heading for every tab', () => {
        expect(markdown).toContain('#### npm\n\n```sh\nnpm install button\n```');
    });
});

describe('markdown of the stories of CSF 4', async () => {
    const markdown = await build({}, [csf()], 'factory');

    it('writes the title of the meta created with preview.meta()', () => {
        expect(markdown).toContain('title: Factory');
        expect(markdown).toContain('category: Fixture');
    });

    it('composes the stories with their preview: its decorators apply, and the ones of the project do not', () => {
        expect(markdown).toContain(
            '#### Primary Action\n\n```tsx\n<div class="preview"><button>Save</button></div>\n```'
        );
    });

    it('renders a story without a render with the one of its meta, and the args of an extension', () => {
        expect(markdown).toContain('#### Danger\n\n```tsx\n<div class="preview"><button>Delete</button></div>\n```');
        expect(markdown).toContain(
            '#### Named button\n\n```tsx\n<div class="preview"><button>Cancel</button></div>\n```'
        );
    });

    it('does not change when the project option is the module of the preview', async () => {
        const withPreview = await build({}, [csfPlugin({ project: './preview.js' })], 'factory');
        expect(withPreview).toBe(markdown);
    });

    it('uses the annotations of a preview given as the project option for the stories of CSF 3', async () => {
        const classic = await build({}, [csfPlugin({ project: './preview.js' })], 'button');
        expect(classic).toContain(
            '#### Primary Action\n\n```tsx\n<div class="preview"><button>Save</button></div>\n```'
        );
    });
});

describe('blocks of the project', async () => {
    const markdown = await build({ components: './vitepress-blocks.js' });

    it('replace the blocks of the package with the same name', () => {
        expect(markdown).toContain('<Story of="fixture-button--primary-action" />');
        expect(markdown).toContain('```html [Second button]\n<button>Cancel</button>\n```');
        expect(markdown).toContain('::: code-group\n\n```sh [npm]\nnpm install button\n```');
    });

    it('keep the other blocks of the package', () => {
        expect(markdown).toContain('title: Button');
    });
});

describe('variants of the blocks', () => {
    // The pages are by their paths with `/`, on Windows too.
    const page = normalizePath(join(fixture, 'button.mdx'));

    // The cache of the Vite of `renderPageVariants`, in the root.
    afterAll(() => rm(join(fixture, 'node_modules'), { recursive: true, force: true }));
    const options = { components: './vitepress-blocks.js', variants: { plain: null }, blocks: ['fixture/blocks'] };

    it('render every page with every set of blocks, from one build', async () => {
        const pages = await renderPageVariants({
            root: fixture,
            input: { button: 'button.mdx' },
            plugins: [csf()],
            ...options,
        });
        expect([...pages.keys()]).toEqual(['', 'plain']);
        const site = pages.get('')?.get(page);
        const plain = pages.get('plain')?.get(page);
        expect(site).toContain('<Story of="fixture-button--primary-action" />');
        expect(site).toContain('::: code-group');
        expect(plain).toContain('title: Button');
        expect(plain).not.toContain('<Story');
        expect(plain).not.toContain('::: code-group');
        expect(plain).toBe(await build({ blocks: ['fixture/blocks'] }));
    });

    it('render a page with the blocks of a variant, in dev', async () => {
        const plugin = markdownPlugin({ input: [], ...options });
        const cacheDir = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const server = await createServer({
            root: fixture,
            configFile: false,
            cacheDir,
            plugins: [...plugin.plugins, csf()],
            publicDir: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
        });
        try {
            const [site] = await plugin.api.render([page]);
            const [plain] = await plugin.api.render([page], 'plain');
            expect(site).toContain('<Story of="fixture-button--primary-action" />');
            expect(plain).not.toContain('<Story');
            expect(plain).toContain('title: Button');
        } finally {
            await server.close();
            await rm(cacheDir, { recursive: true, force: true });
        }
    });
});

describe('the markdown of other pages', () => {
    it('is rendered with the config of the project, its plugins and its root', async () => {
        const cacheDir = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        try {
            const pages = await renderPages({
                config: { root: fixture, cacheDir, logLevel: 'silent', plugins: [csf(), cem()] },
                input: { README: 'button.mdx' },
                blocks: ['fixture/blocks'],
            });
            const markdown = pages.get(normalizePath(join(fixture, 'button.mdx')));
            expect(markdown).toBe(await build({}, [csf(), cem()]));
            expect(markdown).toContain('### Element: `<fixture-button>`');
        } finally {
            await rm(cacheDir, { recursive: true, force: true });
        }
    });
});

describe('the build of the app', () => {
    /**
     * Build the fixture with a client that reads the pages in `generateBundle`, like a site that writes them.
     * @param {(builder: import('vite').ViteBuilder) => Promise<unknown>} run How the app is built.
     * @param {import('vite').BuilderOptions} [builderOptions]
     * @returns {Promise<(string | undefined)[]>} The pages read by the client.
     */
    async function buildApp(run, builderOptions) {
        const tmp = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const plugin = markdownPlugin({ input: { button: 'button.mdx' }, blocks: ['fixture/blocks'] });
        /** @type {Promise<(string | undefined)[]> | undefined} */
        let pages;
        try {
            const builder = await createBuilder({
                root: fixture,
                configFile: false,
                cacheDir: join(tmp, 'cache'),
                plugins: [
                    ...plugin.plugins,
                    csf(),
                    {
                        name: 'consumer',
                        applyToEnvironment: (environment) => environment.name === 'client',
                        async generateBundle() {
                            pages = plugin.api.render([join(fixture, 'button.mdx')]);
                            // The error of the pages is the result of the test, not of the build.
                            await pages.catch(() => undefined);
                        },
                    },
                ],
                publicDir: false,
                logLevel: 'silent',
                builder: builderOptions,
                environments: {
                    client: { build: { outDir: join(tmp, 'client'), rolldownOptions: { input: './project.js' } } },
                },
            });
            await run(builder);
            if (!pages) {
                throw new Error('The client did not read the pages.');
            }
            return await pages;
        } finally {
            await rm(tmp, { recursive: true, force: true });
        }
    }

    it('builds the markdown with the other environments', async () => {
        const [markdown] = await buildApp((builder) => builder.buildApp());
        expect(markdown).toContain('#### Primary Action\n\n```tsx');
    });

    it('builds the markdown when a buildApp of the project does not', async () => {
        let called = false;
        const [markdown] = await buildApp((builder) => builder.buildApp(), {
            buildApp: async (builder) => {
                called = true;
                await builder.build(/** @type {import('vite').BuildEnvironment} */ (builder.environments.client));
            },
        });
        // The buildApp of the project is kept.
        expect(called).toBe(true);
        expect(markdown).toContain('#### Primary Action\n\n```tsx');
    });

    it('fails when the markdown environment is never built', async () => {
        await expect(
            buildApp((builder) =>
                builder.build(/** @type {import('vite').BuildEnvironment} */ (builder.environments.client))
            )
        ).rejects.toThrow(/needs a build of the `markdown` environment/);
    });
});

describe('globals of the pages', () => {
    /**
     * Run with a time zone of the process, and check that the pages did not change it, nor left their globals.
     * @param {() => Promise<string | undefined>} render
     */
    async function check(render) {
        const timeZone = process.env.TZ;
        process.env.TZ = 'Asia/Tokyo';
        try {
            const markdown = await render();
            expect(markdown).toContain('Element: defined. Registry: object. Time zone: UTC.');
            expect(typeof globalThis.customElements).toBe('undefined');
            expect(process.env.TZ).toBe('Asia/Tokyo');
            expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Asia/Tokyo');
        } finally {
            if (timeZone === undefined) {
                delete process.env.TZ;
            } else {
                process.env.TZ = timeZone;
            }
        }
    }

    it('are set only while the pages render, in a build', async () => {
        await check(() => build({}, [], 'globals'));
    });

    it('are set only while the pages render, in dev', async () => {
        const plugin = markdownPlugin({ input: [] });
        const cacheDir = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const server = await createServer({
            root: fixture,
            configFile: false,
            cacheDir,
            plugins: plugin.plugins,
            publicDir: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
        });
        try {
            await check(async () => (await plugin.api.render([join(fixture, 'globals.mdx')]))[0]);
        } finally {
            await server.close();
            await rm(cacheDir, { recursive: true, force: true });
        }
    });
});

describe('front matter', () => {
    it('quotes the values that YAML does not read as the same string', async () => {
        const markdown = await build({}, [], 'meta');
        expect(markdown).toContain(
            '---\ntitle: "@scope: Input"\ncategory: Components/Forms\ndescription: "Inputs: text, numbers # and more"\ntags: "true"\n---'
        );
    });

    it('writes the last part of the title as the title, the others as the category', async () => {
        const markdown = await build();
        expect(markdown).toContain('---\ntitle: Button\ncategory: Fixture\n---');
    });
});

describe('without the project annotations', () => {
    it('writes the stories without their source', async () => {
        const markdown = await build({}, []);
        expect(markdown).toContain('#### Primary Action\n\n```tsx\n\n```');
        expect(markdown).not.toContain('<button>Save</button>');
    });

    it('writes the stories without their source with vite-plugin-csf and no project option', async () => {
        const markdown = await build({}, [csfPlugin()]);
        expect(markdown).toContain('#### Primary Action\n\n```tsx\n\n```');
        expect(markdown).not.toContain('<button>Save</button>');
    });
});

describe('API of the elements', () => {
    it('is written from the analysis of vite-plugin-cem', async () => {
        const markdown = await build({}, [csf(), cem()]);
        // One blank line between the heading of the element and its description, as between the other blocks.
        expect(markdown).toContain('### Element: `<fixture-button>`\n\nA button of the fixture.\n');
        expect(markdown).toMatch(/- \*\*label\*\*.* — The label of the button\./);
        // The default value has backticks: the inline code has more.
        expect(markdown).toContain('- **icon** (default: `` `<svg></svg>` ``) — The template of the icon.');
    });

    it('is loaded only for the elements of the page', async () => {
        /** The elements of the project: their API is loaded (analyzed) only when asked. */
        /** @type {import('vite').Plugin} */
        const elements = {
            name: 'elements',
            resolveId: (id) => (id === 'virtual:custom-elements' ? '\0elements' : null),
            load: (id) =>
                id === '\0elements'
                    ? `export const keys = ['fixture-button', 'other-element'];
export const load = async (tag) => {
    (globalThis.__csfMarkdownLoaded ??= []).push(tag);
};`
                    : null,
        };
        try {
            globalThis.__csfMarkdownLoaded = [];
            await build({ plugins: [elements] });
            expect(globalThis.__csfMarkdownLoaded).toEqual(['fixture-button']);
            globalThis.__csfMarkdownLoaded = [];
            await build({ plugins: [elements] }, [], 'stub');
            expect(globalThis.__csfMarkdownLoaded).toEqual([]);
        } finally {
            Reflect.deleteProperty(globalThis, '__csfMarkdownLoaded');
        }
    });

    it('is not written without the analysis', async () => {
        expect(await build()).not.toContain('Element:');
    });
});

describe('dev', () => {
    it('renders a page when the api asks for it', async () => {
        const plugin = markdownPlugin({ input: [], blocks: ['fixture/blocks'] });
        const cacheDir = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const server = await createServer({
            root: fixture,
            configFile: false,
            cacheDir,
            plugins: [...plugin.plugins, csf(), cem()],
            publicDir: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
        });
        try {
            const [markdown, missing] = await plugin.api.render([
                join(fixture, 'button.mdx'),
                join(fixture, 'missing.mdx'),
            ]);
            expect(markdown).toContain('#### Primary Action\n\n```tsx\n<button>Save</button>\n```');
            expect(markdown).toContain('### Element: `<fixture-button>`');
            expect(missing).toBeUndefined();
        } finally {
            await server.close();
            await rm(cacheDir, { recursive: true, force: true });
        }
    });
    it('replaces the blocks of an installed package, that Node would import', async () => {
        // An installed package is external in dev: Vite leaves its imports to Node, without resolving them.
        const plugin = markdownPlugin({ input: [], blocks: ['tinyglobby'] });
        const cacheDir = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const server = await createServer({
            root: fixture,
            configFile: false,
            cacheDir,
            plugins: plugin.plugins,
            publicDir: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
        });
        try {
            const [markdown] = await plugin.api.render([join(fixture, 'installed.mdx')]);
            expect(markdown).toContain('title: Installed');
            expect(markdown).toContain('# Blocks of an installed package');
        } finally {
            await server.close();
            await rm(cacheDir, { recursive: true, force: true });
        }
    });
});

describe('dev, after a change', () => {
    it('evaluates the pages again only when they are asked', async () => {
        const root = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const value = join(root, 'value.js');
        // Every evaluation of the module is counted.
        const write = (text) =>
            writeFile(
                value,
                `globalThis.__csfMarkdownRuns = (globalThis.__csfMarkdownRuns ?? 0) + 1;\nexport default '${text}';\n`
            );
        await write('one');
        await writeFile(join(root, 'page.mdx'), "import value from './value.js';\n\nValue: {value}\n");
        const plugin = markdownPlugin({ input: [] });
        const server = await createServer({
            root,
            configFile: false,
            cacheDir: join(root, 'cache'),
            plugins: plugin.plugins,
            publicDir: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
        });
        try {
            globalThis.__csfMarkdownRuns = 0;
            expect((await plugin.api.render([join(root, 'page.mdx')]))[0]).toContain('Value: one');
            expect(globalThis.__csfMarkdownRuns).toBe(1);

            await write('two');
            server.watcher.emit('change', value);
            // Nothing is evaluated until a page is asked.
            await new Promise((resolve) => setTimeout(resolve, 300));
            expect(globalThis.__csfMarkdownRuns).toBe(1);

            expect((await plugin.api.render([join(root, 'page.mdx')]))[0]).toContain('Value: two');
            expect(globalThis.__csfMarkdownRuns).toBe(2);
        } finally {
            Reflect.deleteProperty(globalThis, '__csfMarkdownRuns');
            await server.close();
            await rm(root, { recursive: true, force: true });
        }
    });
});

describe('a renderer that stays', () => {
    it('renders the pages again with the modules whose files changed, and the variants', async () => {
        const root = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const renderer = await createPageRenderer({
            root,
            components: './site-blocks.js',
            variants: { plain: null },
        });
        try {
            const page = normalizePath(join(root, 'page.mdx'));
            await writeFile(join(root, 'site-blocks.js'), 'export const LinkTo = () => "site link";\n');
            await writeFile(join(root, 'value.js'), "export const value = 'one';\n");
            await writeFile(
                join(root, 'page.mdx'),
                "import { value } from './value.js';\n\nValue: {value}\n\n<LinkTo>plain link</LinkTo>\n"
            );
            const first = await renderer.render({ page: 'page.mdx' });
            expect(first.get('')?.get(page)).toContain('Value: one');
            expect(first.get('')?.get(page)).toContain('site link');
            expect(first.get('plain')?.get(page)).toContain('plain link');
            // Another modification time, also on file systems that keep it in seconds.
            await writeFile(join(root, 'value.js'), "export const value = 'two';\n");
            await utimes(join(root, 'value.js'), new Date(), new Date(Date.now() + 5000));
            const second = await renderer.render({ page: 'page.mdx' });
            expect(second.get('')?.get(page)).toContain('Value: two');
            expect(second.get('plain')?.get(page)).toContain('Value: two');
        } finally {
            await renderer.close();
            await rm(root, { recursive: true, force: true });
        }
    });

    it('watches no file, also with the config of a project', async () => {
        const root = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        /** @type {unknown} */
        let watch;
        const renderer = await createPageRenderer({
            config: {
                root,
                server: { host: true },
                plugins: [
                    {
                        name: 'watch',
                        configResolved(config) {
                            watch = config.server.watch;
                        },
                    },
                ],
            },
        });
        try {
            // The files that change are found by their modification time when a page is rendered: a watcher would
            // also tell the plugins about the files that other tools write in the root (the output of a build).
            expect(watch).toBeNull();
        } finally {
            await renderer.close();
            await rm(root, { recursive: true, force: true });
        }
    });
});

describe('a native addon', () => {
    it('is left to Node in a build, required by its path', async () => {
        const root = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        try {
            // A module that loads its addon only when it is used, like the canvas of a PDF library.
            await writeFile(join(root, 'native.cjs'), "exports.load = () => require('./lib/addon.node');\n");
            await mkdir(join(root, 'lib'));
            // Not text: the bundler cannot read it.
            await writeFile(join(root, 'lib/addon.node'), Buffer.from([0xff, 0xfe, 0x00, 0xc3, 0x28]));
            await writeFile(join(root, 'page.mdx'), "import { load } from './native.cjs';\n\nLoader: {typeof load}\n");
            const pages = await renderPageVariants({ root, input: { page: 'page.mdx' } });
            expect(pages.get('')?.get(normalizePath(join(root, 'page.mdx')))).toContain('Loader: function');
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    });
});

describe('a namespace import after Meta', () => {
    it('is an error that names the import to move', async () => {
        const root = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        try {
            await writeFile(join(root, 'a.stories.js'), "export default { title: 'A' };\nexport const One = {};\n");
            await writeFile(
                join(root, 'page.mdx'),
                '<Meta title="Page" />\n\nimport * as Stories from \'./a.stories.js\';\n\n# Page\n'
            );
            await expect(renderPageVariants({ root, input: { page: 'page.mdx' } })).rejects.toThrow(
                "Move `import * as Stories from './a.stories.js'` before `<Meta>`"
            );
            // Before it, the page renders.
            await writeFile(
                join(root, 'page.mdx'),
                'import * as Stories from \'./a.stories.js\';\n\n<Meta title="Page" />\n\n# Page\n'
            );
            const pages = await renderPageVariants({ root, input: { page: 'page.mdx' } });
            expect(pages.get('')?.get(normalizePath(join(root, 'page.mdx')))).toContain('# Page');
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    });
});

describe('a package imported dynamically', () => {
    /**
     * The URL of the module of a package, as the page reads it: imported dynamically by a module of the page.
     * @param {string[]} [noExternal]
     */
    const urlOf = async (noExternal) => {
        const root = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        try {
            await mkdir(join(root, 'node_modules/lazy'), { recursive: true });
            await writeFile(join(root, 'node_modules/lazy/package.json'), '{ "name": "lazy", "type": "module" }\n');
            await writeFile(join(root, 'node_modules/lazy/index.js'), 'export const url = import.meta.url;\n');
            await writeFile(join(root, 'lazy.js'), "export const { url } = await import('lazy');\n");
            await writeFile(join(root, 'page.mdx'), "import { url } from './lazy.js';\n\nURL: {url}\n");
            const pages = await renderPageVariants({ root, input: { page: 'page.mdx' }, noExternal });
            const markdown = pages.get('')?.get(normalizePath(join(root, 'page.mdx')));
            return { markdown, module: pathToFileURL(join(root, 'node_modules/lazy/index.js')).href };
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    };

    it('is left to Node in a build, imported by its URL', async () => {
        const { markdown, module } = await urlOf();
        expect(markdown).toContain(`URL: ${module}`);
    });

    it('is bundled with the pages when it is not external', async () => {
        const { markdown, module } = await urlOf(['lazy']);
        expect(markdown).toContain('URL: file:');
        expect(markdown).not.toContain(module);
    });
});

describe('a package replaced by a plugin of the environment', () => {
    /** @type {import('vite').Plugin} */
    const stub = {
        name: 'stub-tinyglobby',
        // Before the resolution of Vite, which would find the package.
        enforce: 'pre',
        resolveId: (id) => (id === 'tinyglobby' ? '\0stub:tinyglobby' : null),
        load: (id) => (id === '\0stub:tinyglobby' ? "export const globSync = () => ['stubbed'];" : null),
    };

    it('is replaced in a build', async () => {
        expect(await build({ plugins: [stub] }, [], 'stub')).toContain('Files: stubbed');
    });

    it('is replaced in dev, when it is not external', async () => {
        const plugin = markdownPlugin({ input: [], noExternal: ['tinyglobby'], plugins: [stub] });
        const cacheDir = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const server = await createServer({
            root: fixture,
            configFile: false,
            cacheDir,
            plugins: plugin.plugins,
            publicDir: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
        });
        try {
            const [markdown] = await plugin.api.render([join(fixture, 'stub.mdx')]);
            expect(markdown).toContain('Files: stubbed');
        } finally {
            await server.close();
            await rm(cacheDir, { recursive: true, force: true });
        }
    });
});
