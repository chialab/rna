import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPages } from '@chialab/vite-plugin-csf/markdown';
import testsPlugin from '@chialab/vite-plugin-csf/tests';
import { literal } from '@chialab/vite-plugin-csf/vite';
import { normalizePath } from 'vite';
import { indexOf, markdownPlugins, renderOptions, resolveConfig } from './options.js';

/**
 * @import { Plugin } from 'vite'
 * @import { ResolvedOptions } from './options.js'
 */

/** The page of the frame of the stories, from the base URL. */
export const PREVIEW_PAGE = '__csf/preview.html';

const CONFIG_ID = 'virtual:vitepress-plugin-csf/config';
const INDEX_ID = 'virtual:vitepress-plugin-csf/index';
const THEME_ID = 'virtual:vitepress-plugin-csf/theme.css';
const EMPTY_THEME = normalizePath(fileURLToPath(new URL('./preview/empty.css', import.meta.url)));
const PREVIEW_MAIN = normalizePath(fileURLToPath(new URL('./preview/main.js', import.meta.url)));

/**
 * The page of the frame of the stories.
 * @param {string} script
 */
const previewHtml = (script) => `<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Preview</title>
        <script type="module" src="${script}"></script>
    </head>
    <body>
        <div id="vp-csf-preview"></div>
    </body>
</html>
`;

const FRONTMATTER = /^---\n[\s\S]*?\n---\n/;
const MARKDOWN_PAGE = /^docs\/([^/]+)\.md$/;

/**
 * The plain markdown of the docs pages (`docs/<id>.md`, for the "Copy as Markdown" button), by id: the markdown blocks
 * of `@chialab/vite-plugin-csf/markdown`, without the components of the site.
 * @param {ResolvedOptions} options
 * @param {string} [id] Only the page with this id.
 * @returns {Promise<Map<string, string>>}
 */
async function docsMarkdown(options, id) {
    const docs = indexOf(options).entries.filter((entry) => entry.type === 'docs' && (!id || entry.id === id));
    if (!docs.length) {
        return new Map();
    }
    const pages = await renderPages(
        renderOptions(options, Object.fromEntries(docs.map((entry) => [entry.id, entry.importPath.slice(1)])))
    );
    return new Map(
        docs.flatMap((entry) => {
            const page = pages.get(normalizePath(resolve(options.root, entry.importPath.slice(1))));
            return page === undefined ? [] : [[entry.id, `${page.replace(FRONTMATTER, '').trim()}\n`]];
        })
    );
}

/**
 * The source of `virtual:vitepress-plugin-csf/index`: the entries of the globs of the stories and of the docs (the
 * `?csf` imports of `@chialab/vite-plugin-csf`), every entry once.
 * @param {ResolvedOptions} options
 */
function indexModule(options) {
    const globs = [...options.docs, ...options.stories].map(
        (glob) => `${normalizePath(resolve(options.root, glob))}?csf`
    );
    return `${globs.map((glob, i) => `import * as index${i} from ${literal(glob)};`).join('\n')}

const indexes = [${globs.map((_, i) => `index${i}`).join(', ')}];
export const entries = [...new Map(indexes.flatMap((index) => index.entries).map((entry) => [entry.id, entry])).values()];
export const importers = Object.assign({}, ...indexes.map((index) => index.importers));
`;
}

/**
 * CSF and MDX in a VitePress site, as plugins of its Vite:
 * - `virtual:vitepress-plugin-csf/config`: the CSF configuration, with its defaults, and the route of the pages;
 * - `virtual:vitepress-plugin-csf/index`: the entries of the stories and of the docs;
 * - `virtual:vitepress-plugin-csf/theme.css`: the stylesheet of the stories;
 * - the page of the frame of the stories (`__csf/preview.html`) and the markdown of the docs pages (`docs/<id>.md`);
 * - the stories (`@chialab/vite-plugin-csf`), the analysis of the elements (`@chialab/vite-plugin-cem`) and the tests.
 * @param {ResolvedOptions} options
 * @returns {Plugin[]}
 */
export default function (options) {
    const config = resolveConfig(options.config);
    /** @type {string | undefined} */
    let preview;
    /** @type {Promise<Map<string, string>> | undefined} */
    let markdown;

    return [
        ...markdownPlugins(options),
        {
            name: 'vitepress-plugin-csf',

            config() {
                // An alias and not a virtual module: CSS `@import` resolves it too.
                return {
                    ssr: {
                        // The theme and the modules of the stories import virtual modules: VitePress renders the pages
                        // with them, also when the packages are installed and not linked.
                        noExternal: ['@chialab/vitepress-plugin-csf', '@chialab/vite-plugin-csf'],
                    },
                    resolve: {
                        alias: [
                            {
                                find: THEME_ID,
                                replacement: options.theme ? resolve(options.root, options.theme) : EMPTY_THEME,
                            },
                        ],
                    },
                    optimizeDeps: {
                        // The theme and the frame import the modules of the plugins.
                        exclude: ['@chialab/vitepress-plugin-csf'],
                        // Dependencies of the theme and of the frame, not of the project; axe and Shiki are loaded on
                        // demand, which the dev server would find late and reload the page for.
                        include: [
                            'axe-core',
                            'shiki/core',
                            'shiki/engine/javascript',
                            'shiki/langs/html.mjs',
                            'shiki/themes/github-light.mjs',
                            'shiki/themes/github-dark.mjs',
                        ].map((dependency) => `@chialab/vitepress-plugin-csf > ${dependency}`),
                    },
                };
            },

            resolveId: {
                filter: { id: [new RegExp(`^${CONFIG_ID}$`), new RegExp(`^${INDEX_ID}$`)] },
                handler: (id) => `\0${id}`,
            },

            load: {
                filter: { id: [new RegExp(`^\0${CONFIG_ID}$`), new RegExp(`^\0${INDEX_ID}$`)] },
                handler(id) {
                    if (id === `\0${INDEX_ID}`) {
                        // The pages are rendered in Node with the entries only: the stories are imported in the
                        // browser, and their modules (and the libraries of the components) stay out of the server.
                        return this.environment.config.consumer === 'server'
                            ? `export const entries = ${literal(indexOf(options).entries)};\nexport const importers = {};\n`
                            : indexModule(options);
                    }
                    return Object.entries({ ...config, route: options.route, tests: !!options.tests })
                        .map(
                            ([key, value]) =>
                                `export const ${key} = ${value === undefined ? 'undefined' : literal(value)};`
                        )
                        .join('\n');
                },
            },

            configureServer(server) {
                // Before the middleware of VitePress, which answers every page with the ones of the site.
                server.middlewares.use(async (request, response, next) => {
                    const { base } = server.config;
                    /** @type {string} */
                    let pathname;
                    try {
                        pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
                    } catch {
                        // A malformed URL is not a page of the CSF preview: Vite answers it.
                        next();
                        return;
                    }
                    const path = pathname.startsWith(base) ? pathname.slice(base.length) : '';
                    try {
                        if (path === PREVIEW_PAGE) {
                            response.setHeader('Content-Type', 'text/html');
                            response.end(
                                await server.transformIndexHtml(request.url ?? '/', previewHtml(`/@fs${PREVIEW_MAIN}`))
                            );
                            return;
                        }
                        const id = path.match(MARKDOWN_PAGE)?.[1];
                        const markdown = id ? (await docsMarkdown(options, id)).get(id) : undefined;
                        if (markdown !== undefined) {
                            response.setHeader('Content-Type', 'text/plain; charset=utf-8');
                            response.end(markdown);
                            return;
                        }

                        next();
                    } catch (error) {
                        next(error);
                    }
                });
            },

            buildStart() {
                // VitePress builds the client and the server one at a time: only the client has the page of the frame.
                if (this.environment.config.consumer === 'client' && this.environment.mode === 'build') {
                    preview = this.emitFile({ type: 'chunk', id: PREVIEW_MAIN, name: 'csf-preview' });
                    // The markdown of the docs pages is rendered by a build of its own: alongside the client.
                    markdown = docsMarkdown(options);
                    markdown.catch(() => {});
                }
            },

            async generateBundle() {
                if (!preview) {
                    return;
                }
                this.emitFile({
                    type: 'asset',
                    fileName: PREVIEW_PAGE,
                    source: previewHtml(`${this.environment.config.base}${this.getFileName(preview)}`),
                });
                preview = undefined;
                const pages = markdown;
                markdown = undefined;
                for (const [id, source] of await (pages ?? docsMarkdown(options))) {
                    this.emitFile({ type: 'asset', fileName: `docs/${id}.md`, source });
                }
            },
        },
        ...(options.tests
            ? [testsPlugin(options.tests === true ? {} : options.tests, () => indexOf(options).importPaths)]
            : []),
    ];
}
