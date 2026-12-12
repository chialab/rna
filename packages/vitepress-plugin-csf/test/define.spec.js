import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { defineStories, storiesOf, storiesPlugin } from '../lib/index.js';
import { renderOptions, resolveOptions } from '../lib/options.js';

/**
 * A copy of the fixture, in the folder of the tests for its dependencies: the builds of the markdown of its pages (the
 * dynamic route renders them too) have their cache in its root, and the other tests build the pages of the fixture at
 * the same time.
 */
const root = mkdtempSync(join(fileURLToPath(new URL('.', import.meta.url)), '.tmp-define-'));
cpSync(fileURLToPath(new URL('./fixture', import.meta.url)), root, {
    recursive: true,
    filter: (source) => !source.includes('node_modules'),
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** The options of the fixture site, with a preview and its specifier. */
const input = {
    root,
    stories: ['*.stories.js'],
    docs: ['*.mdx'],
    preview: './project.js',
    previewId: '#fixture/preview',
    cem: { sources: ['button-element.js'] },
};

describe('the stories of a project', () => {
    it('have the options with their defaults', () => {
        const stories = defineStories(input);
        expect(stories.options).toEqual(resolveOptions(input));
        expect(stories.options.route).toBe('/components/');
    });

    it('give the plugins of the stories, with the specifier of the preview, out of the markdown environment', async () => {
        const plugins = defineStories(input).plugins();
        expect(plugins.map((plugin) => plugin.name)).toEqual([
            'vitepress-plugin-csf:stories',
            'vite-plugin-csf',
            'vite-plugin-cem',
        ]);
        const csf = plugins.find((plugin) => plugin.name === 'vite-plugin-csf');
        expect(csf?.resolveId.filter.id.test('#fixture/preview')).toBe(true);
        const resolved = await csf?.resolveId.handler.call({ resolve: async (id) => ({ id }) }, '#fixture/preview');
        expect(resolved).toEqual({ id: resolve(root, 'project.js') });
        expect(csf?.applyToEnvironment?.({ name: 'markdown' })).toBe(false);
        expect(csf?.applyToEnvironment?.({ name: 'client' })).toBe(true);
        const apply = /** @type {(config: object) => boolean} */ (csf?.apply);
        expect(apply({})).toBe(true);
        expect(apply({ build: { lib: { entry: 'src/index.ts' } } })).toBe(false);
    });

    it('are found in a config that has their plugins', () => {
        const stories = defineStories(input);
        expect(storiesOf({ plugins: [{ name: 'other' }, [false, stories.plugins()]] })).toBe(stories);
        expect(storiesOf({ plugins: [storiesPlugin(input)] }).options.root).toBe(root);
        expect(() => storiesOf({ plugins: [] })).toThrow('The config has no stories');
    });

    it('give the plugins of the site only, without the ones of the stories', () => {
        const names = defineStories(input)
            .site()
            .map((plugin) => plugin.name);
        expect(names).toEqual(['vitepress-plugin-csf:pages', 'vitepress-plugin-csf']);
    });

    it('give the site the stylesheet of the stories', () => {
        const stories = defineStories(input);
        /** @param {import('vite').Plugin[]} plugins */
        const themeOf = (plugins) => {
            const plugin = /** @type {any} */ (plugins.find((plugin) => plugin.name === 'vitepress-plugin-csf'));
            return plugin.config({}).resolve.alias[0].replacement;
        };
        expect(themeOf(stories.site({ theme: 'theme.css' }))).toBe(resolve(root, 'theme.css'));
        expect(themeOf(stories.site())).not.toBe(resolve(root, 'theme.css'));
    });

    it('give the links, the pages and the files of the stories of the site', async () => {
        const stories = defineStories(input);
        expect(stories.links().get('fixture-button--docs')).toBe('/components/fixture/button/');
        expect(stories.storyFiles()).toContain('components/fixture/button/primary-action.md');
        const { paths } = stories.paths();
        expect((await paths()).map((page) => page.params.entry)).toContain('fixture-button--primary-action');
        expect(typeof stories.searchRender()).toBe('function');
    });

    it('give the options of the markdown of other pages', () => {
        const stories = defineStories(input);
        const markdown = stories.markdown({ README: 'button.mdx' });
        expect(markdown).toMatchObject({ root, input: { README: 'button.mdx' } });
        // No Vite config in the root of the fixture.
        expect(markdown.configFile).toBe(false);
        expect(markdown.plugins?.map((plugin) => plugin.name)).toEqual(
            renderOptions(resolveOptions(input), {}).plugins?.map((plugin) => plugin.name)
        );
    });

    it('write the markdown of other pages with the configuration of the site', { timeout: 60_000 }, async () => {
        const outDir = mkdtempSync(join(tmpdir(), 'csf-write-'));
        try {
            await defineStories(input).writeMarkdown({
                input: { 'button/README': 'button.mdx' },
                outDir: relative(root, outDir),
            });
            const readme = readFileSync(join(outDir, 'button/README.md'), 'utf-8');
            expect(readme).toContain('# Button');
            // The API of the element, from the analysis of the elements of the site.
            expect(readme).toContain('`<fixture-button>`');
            expect(process.env.NODE_ENV).toBe('test');
        } finally {
            rmSync(outDir, { recursive: true, force: true });
        }
    });

    it('write the markdown of other pages with the plugins of the Vite config of their root', {
        timeout: 60_000,
    }, async () => {
        const project = mkdtempSync(join(tmpdir(), 'csf-config-'));
        try {
            // The plugin of the config gives the page a module; the plugins of the stories of the config stay out of
            // the markdown environment, which has its own.
            writeFileSync(
                join(project, 'vite.config.mjs'),
                `import { storiesPlugin } from ${JSON.stringify(new URL('../lib/index.js', import.meta.url).href)};
export default {
    plugins: [
        {
            name: 'greeting',
            resolveId: (id) => (id === 'virtual:greeting' ? '\\0virtual:greeting' : undefined),
            load: (id) => (id === '\\0virtual:greeting' ? 'export default "Hello from the config";' : undefined),
        },
        storiesPlugin({ root: ${JSON.stringify(project)}, stories: [] }),
    ],
};
`
            );
            writeFileSync(
                join(project, 'page.mdx'),
                `import greeting from 'virtual:greeting';\n\n# Page\n\n{greeting}\n`
            );
            // The config of the root, as Vite finds it.
            const stories = defineStories({ root: project, stories: [] });
            expect(stories.markdown({}).configFile).toBe(resolve(project, 'vite.config.mjs'));
            await stories.writeMarkdown({ input: { README: 'page.mdx' } });
            expect(readFileSync(join(project, 'README.md'), 'utf-8')).toContain('Hello from the config');
        } finally {
            rmSync(project, { recursive: true, force: true });
        }
    });
});
