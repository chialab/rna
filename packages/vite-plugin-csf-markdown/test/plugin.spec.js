import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import cemPlugin from '@chialab/vite-plugin-cem';
import { createBuilder, createServer } from 'vite';
import { describe, expect, it } from 'vitest';
import markdownPlugin, { MARKDOWN_ENVIRONMENT } from '../lib/index.js';

const fixture = fileURLToPath(new URL('./fixture', import.meta.url));

/**
 * Build the fixture page with the given options of the plugin, and read its markdown.
 * @param {Partial<import('../lib/index.js').MarkdownOptions>} [options]
 * @param {import('vite').Plugin[]} [plugins] More plugins of the config.
 * @returns {Promise<string>}
 */
async function build(options = {}, plugins = []) {
    const tmp = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
    try {
        const plugin = markdownPlugin({
            project: './project.js',
            input: { button: 'button.mdx' },
            outDir: join(tmp, 'out'),
            blocks: ['fixture/blocks'],
            ...options,
        });
        const builder = await createBuilder({
            root: fixture,
            configFile: false,
            // The bundle of the pages: its external modules are imported by their absolute paths.
            cacheDir: join(tmp, 'cache'),
            plugins: [...plugin.plugins, ...plugins],
            publicDir: false,
            logLevel: 'silent',
        });
        await builder.build(
            /** @type {import('vite').BuildEnvironment} */ (builder.environments[MARKDOWN_ENVIRONMENT])
        );
        return await readFile(join(tmp, 'out/button.md'), 'utf-8');
    } finally {
        await rm(tmp, { recursive: true, force: true });
    }
}

describe('markdown of the MDX docs', async () => {
    const markdown = await build();

    it('writes the page to the output directory', () => {
        expect(markdown).toContain('title: Button');
        expect(markdown).toContain('# Button');
    });

    it('writes the source of a story with the adapter of the project', () => {
        expect(markdown).toContain('<button>Save</button>');
    });

    it('labels the source of a story with its name, or the name of its export', () => {
        expect(markdown).toContain('```tsx [Primary Action]\n<button>Save</button>\n```');
        expect(markdown).toContain('```tsx [Second button]\n<button>Cancel</button>\n```');
    });

    it('writes a code group as a heading for every tab', () => {
        expect(markdown).toContain('#### npm\n\n```sh\nnpm install button\n```');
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

describe('API of the elements', () => {
    it('is written from the analysis of vite-plugin-cem', async () => {
        const markdown = await build({}, [cemPlugin({ sources: ['button-element.js'], fileName: false })]);
        expect(markdown).toContain('### Element: `<fixture-button>`');
        expect(markdown).toContain('A button of the fixture.');
        expect(markdown).toMatch(/- \*\*label\*\*.* — The label of the button\./);
    });

    it('is not written without the analysis', async () => {
        expect(await build()).not.toContain('Element:');
    });
});

describe('dev', () => {
    it('renders a page when the api asks for it', async () => {
        const plugin = markdownPlugin({ project: './project.js', input: [], blocks: ['fixture/blocks'] });
        const cacheDir = await mkdtemp(join(tmpdir(), 'csf-markdown-'));
        const server = await createServer({
            root: fixture,
            configFile: false,
            cacheDir,
            plugins: [...plugin.plugins, cemPlugin({ sources: ['button-element.js'], fileName: false })],
            publicDir: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
        });
        try {
            const [markdown, missing] = await plugin.api.render([
                join(fixture, 'button.mdx'),
                join(fixture, 'missing.mdx'),
            ]);
            expect(markdown).toContain('```tsx [Primary Action]\n<button>Save</button>\n```');
            expect(markdown).toContain('### Element: `<fixture-button>`');
            expect(missing).toBeUndefined();
        } finally {
            await server.close();
            await rm(cacheDir, { recursive: true, force: true });
        }
    });
});
