import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { normalizePath } from 'vite';
import { describe, expect, it, vi } from 'vitest';
import { absoluteGlob, renderOptions, resolveOptions, sharedAnalysis } from '../lib/options.js';

describe('the options of the site', () => {
    it('makes the globs absolute, the negations too', () => {
        // With the drive of the root on Windows, and `/`.
        const root = normalizePath(resolve('/project'));
        expect(absoluteGlob('/project', 'src/**/*.ts')).toBe(`${root}/src/**/*.ts`);
        expect(absoluteGlob('/project', '!**/*.stories.*')).toBe(`!${root}/**/*.stories.*`);
        expect(absoluteGlob('/project', '!src/**/*.test.ts')).toBe(`!${root}/src/**/*.test.ts`);
    });

    it('takes the stories and their index from the plugin of the Vite config, the rest from the site', () => {
        const csf = csfPlugin({
            root: '/project',
            stories: ['src/*.stories.ts'],
            docs: ['src/*.mdx'],
            order: ['Forms'],
            tags: { beta: { label: 'Beta', type: 'warning' } },
            globalParams: { locale: 'lng' },
        });
        const options = resolveOptions(
            { plugins: [{ name: 'other' }, [false, csf]] },
            { route: '/docs/', theme: 'theme.css', tools: { theme: false } }
        );
        expect(options.root).toBe(resolve('/project'));
        expect(options.stories).toEqual(['src/*.stories.ts']);
        expect(options.docs).toEqual(['src/*.mdx']);
        expect(options.order).toEqual(['Forms']);
        expect(options.tags).toEqual({ beta: { label: 'Beta', type: 'warning' } });
        expect(options.globalParams).toEqual({ locale: 'lng' });
        // The defaults of the globals of `@chialab/vite-plugin-csf`.
        expect(options.globalTypes.map((global) => global.id)).toEqual(['theme', 'direction', 'motion']);
        expect(options.route).toBe('/docs/');
        expect(options.theme).toBe('theme.css');
        expect(options.tools).toEqual({ theme: false });
        expect(options.viewports.map((viewport) => viewport.id)).toContain('mobile');
        expect(options.blocks).toEqual(['@chialab/vitepress-plugin-csf/blocks']);
    });

    it('needs the plugin of the stories in the Vite config', () => {
        expect(() => resolveOptions({ plugins: [] })).toThrow(
            'The Vite config has no plugin of @chialab/vite-plugin-csf.'
        );
    });

    it('renders the pages with the Vite config of the root of the stories, and the plugins of the markdown option', () => {
        const project = mkdtempSync(join(tmpdir(), 'csf-options-'));
        try {
            const plugin = { name: 'project-plugin' };
            const site = { markdown: { noExternal: ['my-library'], plugins: [plugin] } };
            const config = { plugins: [csfPlugin({ root: project, stories: [] })] };
            expect(renderOptions(resolveOptions(config, site), {}).configFile).toBe(false);
            writeFileSync(join(project, 'vite.config.mjs'), 'export default {};\n');
            const render = renderOptions(resolveOptions(config, site), { page: 'src/page.mdx' });
            expect(render.root).toBe(project);
            expect(render.configFile).toBe(join(project, 'vite.config.mjs'));
            expect(render.input).toEqual({ page: 'src/page.mdx' });
            expect(render.blocks).toEqual(['@chialab/vitepress-plugin-csf/blocks']);
            expect(render.noExternal).toEqual(['my-library']);
            expect(render.plugins).toEqual([plugin]);
        } finally {
            rmSync(project, { recursive: true, force: true });
        }
    });

    it('builds the markdown of the pages with the analysis of the elements of the site', () => {
        const site = { name: 'vite-plugin-cem', api: { manifest: vi.fn(), use: vi.fn() } };
        const options = resolveOptions({ plugins: [csfPlugin({ root: '/project', stories: [] }), [site]] });
        expect(options.cem).toBe(site.api);
        const own = { name: 'vite-plugin-cem', api: { manifest: vi.fn(), use: vi.fn() } };
        const plugin = sharedAnalysis(/** @type {NonNullable<typeof options.cem>} */ (options.cem));
        const configResolved = /** @type {(config: unknown) => void} */ (plugin.configResolved);
        configResolved({ plugins: [{ name: 'other' }, own] });
        expect(own.api.use).toHaveBeenCalledWith(site.api);
        // The site itself, and a config without the plugin.
        configResolved({ plugins: [site] });
        configResolved({ plugins: [] });
        expect(site.api.use).not.toHaveBeenCalled();
        expect(own.api.use).toHaveBeenCalledTimes(1);
    });
});

describe('the plugins of the site', () => {
    /**
     * The config of the main plugin of the site, once the options have the ones of the stories.
     * @param {import('../lib/options.js').SiteOptions} site
     * @param {import('vite').Plugin} csf
     */
    async function configOf(site, csf) {
        const { default: plugins } = await import('../lib/plugin.js');
        const list = plugins(site);
        const config = { plugins: [csf] };
        const options = /** @type {any} */ (list.find((item) => item.name === 'vitepress-plugin-csf:options')?.config);
        options.handler(config);
        const main = /** @type {any} */ (list.find((item) => item.name === 'vitepress-plugin-csf'));
        return /** @type {import('vite').UserConfig} */ (main.config(config));
    }

    it('bundles the theme and the modules of the stories in the render of the pages', async () => {
        const config = await configOf({}, csfPlugin({ root: '/project' }));
        expect(config.ssr?.noExternal).toEqual(['@chialab/vitepress-plugin-csf', '@chialab/vite-plugin-csf']);
    });

    it('scans the project annotations for the dependencies to optimize', async () => {
        const config = await configOf({}, csfPlugin({ root: '/project', project: './project.ts' }));
        expect(config.optimizeDeps?.entries).toEqual([normalizePath(resolve('/project/project.ts'))]);
    });

    it('gives the frame and the pages the stylesheet of the stories, from their root', async () => {
        const config = await configOf({ theme: 'theme.css' }, csfPlugin({ root: '/project' }));
        const [alias] = /** @type {{ find: string; replacement: string }[]} */ (config.resolve?.alias ?? []);
        expect(alias?.replacement).toBe(resolve('/project/theme.css'));
    });
});
