import { fileURLToPath } from 'node:url';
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

const { docsMarkdown, forgetDocs, lastDocs, renderDocs, takeDocsMarkdown } = await import('../lib/docs.js');
const { resolveOptions } = await import('../lib/options.js');
const { default: preview } = await import('./fixture/preview.js');

describe('the markdown of the docs pages', { timeout: 60_000 }, () => {
    const options = resolveOptions({ ...preview, root: fileURLToPath(new URL('./fixture', import.meta.url)) });

    it('renders the pages with the blocks of the site and plain, in one build', async () => {
        render.calls.length = 0;
        const { site, plain } = await renderDocs(options);
        expect(render.calls).toHaveLength(1);
        expect(site.get('fixture-button--docs')).toContain('<Story of="fixture-button--primary-action"');
        expect(plain.get('fixture-button--docs')).toContain('# Button');
        expect(plain.get('fixture-button--docs')).not.toContain('<Story');
    });

    it('leaves the source of the stories to the plain markdown, and gives the API the markdown of the export, without its headings', async () => {
        const { site, plain } = await renderDocs(options);
        const page = site.get('fixture-button--docs');
        expect(page).toContain('<Story of="fixture-button--primary-action" />');
        expect(page).not.toContain('<button>Save</button>');
        expect(plain.get('fixture-button--docs')).toContain('<button>Save</button>');
        expect(page).toContain('<ArgTypes of="fixture-button">\n\n**Element: `<fixture-button>`**');
        expect(page).toContain('**Properties**\n\n- **label** `string`');
        expect(page).not.toMatch(/^#+ (Element|Properties)/m);
    });

    it('writes the plain markdown of the build from the last render, until the build forgets it', async () => {
        render.calls.length = 0;
        const { plain } = await renderDocs(options);
        expect(await takeDocsMarkdown(options)).toBe(plain);
        expect(render.calls).toHaveLength(1);
        forgetDocs(options);
        const again = await takeDocsMarkdown(options);
        expect(render.calls).toHaveLength(2);
        expect(render.calls[1].variants).toBeUndefined();
        expect(again).toEqual(plain);
    });

    it('keeps the render for the search of the same build, after the build took the plain markdown', async () => {
        render.calls.length = 0;
        const docs = await renderDocs(options);
        await takeDocsMarkdown(options);
        expect(await lastDocs(options)).toBe(docs);
        expect(render.calls).toHaveLength(1);
        forgetDocs(options);
    });

    it('renders the same pages in dev from a renderer that stays, without a build', async () => {
        const built = await renderDocs(options);
        forgetDocs(options);
        render.calls.length = 0;
        vi.stubEnv('NODE_ENV', 'development');
        try {
            const docs = await renderDocs(options);
            expect(docs).toEqual(built);
            expect(await docsMarkdown(options, 'fixture-button--docs')).toBe(built.plain.get('fixture-button--docs'));
            expect(render.calls).toHaveLength(0);
        } finally {
            vi.unstubAllEnvs();
            forgetDocs(options);
        }
    });
});
