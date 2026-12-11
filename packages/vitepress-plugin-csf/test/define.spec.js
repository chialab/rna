import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePath } from 'vite';
import { describe, expect, it } from 'vitest';
import { defineStories } from '../lib/index.js';
import { renderOptions, resolveOptions } from '../lib/options.js';

const root = fileURLToPath(new URL('./fixture', import.meta.url));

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

    it('give the plugins of the site, with the specifier of the preview', async () => {
        const plugins = defineStories(input).plugins();
        const csf = plugins.find((plugin) => plugin.name === 'vite-plugin-csf');
        expect(plugins.map((plugin) => plugin.name)).toContain('vitepress-plugin-csf');
        expect(csf?.resolveId.filter.id.test('#fixture/preview')).toBe(true);
        const resolved = await csf?.resolveId.handler.call({ resolve: async (id) => ({ id }) }, '#fixture/preview');
        expect(resolved).toEqual({ id: resolve(root, 'project.js') });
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

    it('give a project of Vitest for the visual tests of the stories, with their preview', async () => {
        const project = defineStories(input).visualTests({ networkIdleTimeout: 1_000 });
        expect(project.extends).toBe(true);
        expect(project.test).toEqual({ name: 'visual', dir: root, include: ['*.stories.js'] });
        const plugins = await Promise.all(project.plugins);
        const names = plugins.map((plugin) => /** @type {{ name: string }} */ (plugin).name);
        expect(names).toEqual(['vite-plugin-csf', 'vite-plugin-cem', 'csf-visual-regression-plugin']);
        const visual = /** @type {import('vite').Plugin} */ (plugins[2]);
        const transform = /** @type {(code: string, id: string) => { code: string } | null} */ (visual.transform);
        const story = normalizePath(resolve(root, 'button.stories.js'));
        const code = transform('export {};', story)?.code ?? '';
        expect(code).toContain(JSON.stringify(normalizePath(resolve(root, 'project.js'))));
        expect(code).toContain('timeout: 1000');
        expect(transform('export {};', normalizePath(resolve(root, 'button-element.js')))).toBeNull();
        expect(defineStories(input).visualTests({ name: 'screenshots' }).test.name).toBe('screenshots');
    });

    it('need a preview for the visual tests', () => {
        const { preview: _preview, ...withoutPreview } = input;
        expect(() => defineStories(withoutPreview).visualTests()).toThrow('set the `preview` option');
        expect(defineStories({ ...withoutPreview, project: './project.js' }).visualTests().test.name).toBe('visual');
    });
});
