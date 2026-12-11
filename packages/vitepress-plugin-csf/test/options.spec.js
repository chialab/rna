import { resolve } from 'node:path';
import { normalizePath } from 'vite';
import { describe, expect, it } from 'vitest';
import { absoluteGlob, markdownOptions, renderOptions, resolveOptions } from '../lib/options.js';

describe('the options of the site', () => {
    it('makes the globs absolute, the negations too', () => {
        // With the drive of the root on Windows, and `/`.
        const root = normalizePath(resolve('/project'));
        expect(absoluteGlob('/project', 'src/**/*.ts')).toBe(`${root}/src/**/*.ts`);
        expect(absoluteGlob('/project', '!**/*.stories.*')).toBe(`!${root}/**/*.stories.*`);
        expect(absoluteGlob('/project', '!src/**/*.test.ts')).toBe(`!${root}/src/**/*.test.ts`);
    });

    it('renders the pages with the plugins and the packages of the markdown option', () => {
        const plugin = { name: 'project-plugin' };
        const options = resolveOptions({
            root: '/project',
            stories: ['src/*.stories.ts'],
            markdown: { noExternal: ['my-library'], plugins: [plugin] },
        });
        const render = renderOptions(options, { page: 'src/page.mdx' });
        // The root of the options, with the drive on Windows.
        expect(render.root).toBe(resolve('/project'));
        expect(render.input).toEqual({ page: 'src/page.mdx' });
        expect(render.blocks).toEqual(['@chialab/vitepress-plugin-csf/blocks']);
        expect(render.noExternal).toEqual(['my-library']);
        expect(render.plugins?.[0]).toBe(plugin);
        expect(render.plugins?.map((item) => /** @type {{ name: string }} */ (item).name)).toContain('vite-plugin-cem');
    });
});

describe('the markdown options of the site', () => {
    it('gives the options of the markdown of other pages with the ones of the site', () => {
        const plugin = { name: 'project-plugin' };
        const options = {
            root: '/project',
            stories: ['src/*.stories.ts'],
            markdown: { noExternal: ['my-library'], plugins: [plugin] },
        };
        const markdown = markdownOptions(options, { README: 'src/page.mdx' });
        expect(markdown.root).toBe(resolve('/project'));
        expect(markdown.input).toEqual({ README: 'src/page.mdx' });
        expect(markdown.blocks).toEqual(['@chialab/vitepress-plugin-csf/blocks']);
        expect(markdown.noExternal).toEqual(['my-library']);
        expect(markdown.plugins?.[0]).toBe(plugin);
    });
});

describe('the plugins of the site', () => {
    it('bundles the theme and the modules of the stories in the render of the pages', async () => {
        const { default: plugins } = await import('../lib/plugin.js');
        const plugin = plugins(resolveOptions({ root: '/project', stories: [] })).find(
            (item) => item.name === 'vitepress-plugin-csf'
        );
        expect(plugin).toBeDefined();
        const config = /** @type {() => import('vite').UserConfig} */ (
            /** @type {import('vite').Plugin} */ (plugin).config
        )();
        expect(config.ssr?.noExternal).toEqual(['@chialab/vitepress-plugin-csf', '@chialab/vite-plugin-csf']);
    });

    it('scans the project annotations for the dependencies to optimize', async () => {
        const { default: plugins } = await import('../lib/plugin.js');
        const plugin = plugins(resolveOptions({ root: '/project', stories: [], project: './project.ts' })).find(
            (item) => item.name === 'vitepress-plugin-csf'
        );
        const config = /** @type {() => import('vite').UserConfig} */ (
            /** @type {import('vite').Plugin} */ (plugin).config
        )();
        expect(config.optimizeDeps?.entries).toEqual([normalizePath(resolve('/project/project.ts'))]);
    });
});
