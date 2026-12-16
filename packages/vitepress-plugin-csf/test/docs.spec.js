import { describe, expect, it, vi } from 'vitest';

const render = vi.hoisted(() => ({ calls: /** @type {any[]} */ ([]) }));

vi.mock('@chialab/vite-plugin-csf/markdown', async (importOriginal) => {
    const markdown = /** @type {typeof import('@chialab/vite-plugin-csf/markdown')} */ (await importOriginal());
    return {
        ...markdown,
        /** @type {typeof markdown.renderPageVariants} */
        renderPageVariants: (options) => {
            render.calls.push(options);
            return markdown.renderPageVariants(options);
        },
    };
});

const { forgetDocs, lastDocs, renderDocs } = await import('../lib/docs.js');
const { resolveOptions } = await import('../lib/options.js');
const { default: viteConfig } = await import('./fixture/vite.config.js');
const { default: site } = await import('./fixture/site.js');

describe('the markdown of the docs pages', { timeout: 60_000 }, () => {
    const options = resolveOptions(viteConfig, site);

    it('renders the pages with the blocks of the site, in one build', async () => {
        render.calls.length = 0;
        const docs = await renderDocs(options);
        expect(render.calls).toHaveLength(1);
        expect(render.calls[0].variants).toBeUndefined();
        expect(docs.get('fixture-button--docs')).toContain('# Button');
        expect(docs.get('fixture-button--docs')).toContain('<Story of="fixture-button--primary-action"');
    });

    it('gives the source of the stories to the machines only, and the API the markdown of the export, without its headings', async () => {
        const page = (await renderDocs(options)).get('fixture-button--docs');
        expect(page).toContain(
            '<Story of="fixture-button--primary-action" />\n\n<llm-only>\n\n#### Primary Action\n\n```tsx\n<button>Save</button>\n```\n\n</llm-only>'
        );
        expect(page).toContain('<ArgTypes of="fixture-button">\n\n**Element: `<fixture-button>`**');
        expect(page).toContain('**Properties**\n\n- **label** `string`');
        expect(page).not.toMatch(/^#+ (Element|Properties)/m);
    });

    it('keeps the custom containers of VitePress', async () => {
        const page = (await renderDocs(options)).get('fixture-button--docs');
        expect(page).toContain('::: warning Careful\n\nDo not press it **twice**.\n\n:::');
    });

    it('keeps the render for the pages and the search of the same build, until the build forgets it', async () => {
        render.calls.length = 0;
        const docs = await renderDocs(options);
        expect(await lastDocs(options)).toBe(docs);
        expect(render.calls).toHaveLength(1);
        forgetDocs(options);
        await lastDocs(options);
        expect(render.calls).toHaveLength(2);
        forgetDocs(options);
    });

    it('renders the same pages in dev from a renderer that stays, without a build', async () => {
        const built = await renderDocs(options);
        forgetDocs(options);
        render.calls.length = 0;
        vi.stubEnv('NODE_ENV', 'development');
        try {
            expect(await renderDocs(options)).toEqual(built);
            expect(render.calls).toHaveLength(0);
        } finally {
            vi.unstubAllEnvs();
            forgetDocs(options);
        }
    });
});

describe('the markdown of a docs page for the machines', async () => {
    const { machineMarkdown } = await import('../lib/docs.js');

    it('keeps the content for the machines and leaves out the components of the theme, outside of the code', () => {
        const page = [
            '# Button',
            '',
            '<Story of="button--primary" />',
            '',
            '<llm-only>',
            '',
            '#### Primary',
            '',
            '```tsx',
            '<Button />',
            '```',
            '',
            '</llm-only>',
            '',
            '<ArgTypes of="x-button">',
            '',
            '**Properties**',
            '',
            '</ArgTypes>',
        ].join('\n');
        expect(machineMarkdown(page)).toBe('# Button\n\n#### Primary\n\n```tsx\n<Button />\n```\n\n**Properties**\n');
    });
});
