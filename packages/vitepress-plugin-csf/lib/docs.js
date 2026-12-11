import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPageRenderer, renderPageVariants } from '@chialab/vite-plugin-csf/markdown';
import { normalizePath } from 'vite';
import { indexOf, renderOptions } from './options.js';

/**
 * @import { ResolvedOptions } from './options.js'
 */

/**
 * The markdown of the docs pages, by id: `site` with the blocks of the site (the content of the pages of the dynamic
 * route), `plain` with the markdown blocks of `@chialab/vite-plugin-csf/markdown` alone (`docs/<id>.md`, for the "Copy
 * as Markdown" button).
 * @typedef {{ site: Map<string, string>; plain: Map<string, string> }} DocsMarkdown
 */

/** The markdown blocks of the pages of the site (`markdown.js`). */
const BLOCKS = normalizePath(fileURLToPath(new URL('./markdown.js', import.meta.url)));

const FRONTMATTER = /^---\n[\s\S]*?\n---\n/;

/** The key of the renders of the docs on `globalThis`. */
const CACHE = Symbol.for('@chialab/vitepress-plugin-csf/docs');

/**
 * The last render of the docs of every site, by its options: the dynamic route renders them while VitePress reads its
 * config, the build of the site takes the plain markdown from there, and the search the pages, instead of rendering
 * them again. On
 * `globalThis`, for the module of the dynamic route and the one of the config may be loaded twice.
 * @type {Map<string, Promise<DocsMarkdown>>}
 */
const rendered = Reflect.get(globalThis, CACHE) ?? new Map();
Reflect.set(globalThis, CACHE, rendered);

/** The key of the renderers of the docs on `globalThis`. */
const RENDERERS = Symbol.for('@chialab/vitepress-plugin-csf/renderers');

/**
 * The renderers of the docs of the sites in dev, by their options: a dev server of the markdown environment that stays,
 * so that a save renders again only the modules it changed instead of building every page.
 * @type {Map<string, ReturnType<typeof createPageRenderer>>}
 */
const renderers = Reflect.get(globalThis, RENDERERS) ?? new Map();
Reflect.set(globalThis, RENDERERS, renderers);

/**
 * The key of the docs of a site.
 * @param {ResolvedOptions} options
 */
const keyOf = (options) => JSON.stringify([options.root, options.docs, options.stories]);

/** Whether the docs are rendered for a dev server: a build of the site, and the tests, build them once. */
export const isDev = () => process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test';

/**
 * The markdown of the pages, with the blocks of the site and plain, from the renderer of the site.
 * @param {ResolvedOptions} options
 * @param {Record<string, string>} input
 */
function renderInDev(options, input) {
    const key = keyOf(options);
    let renderer = renderers.get(key);
    if (!renderer) {
        renderer = createPageRenderer({
            ...renderOptions(options, {}),
            components: BLOCKS,
            variants: { plain: null },
        });
        renderers.set(key, renderer);
        renderer.catch(() => renderers.delete(key));
    }
    return renderer.then((pages) => pages.render(input));
}

/**
 * The markdown of the docs pages, with the blocks of the site and plain, from one build of the pages.
 * @param {ResolvedOptions} options
 * @param {string} [id] Only the page with this id.
 * @param {boolean} [withSite] Render the pages with the blocks of the site too.
 * @returns {Promise<DocsMarkdown>}
 */
async function render(options, id, withSite = true) {
    const docs = indexOf(options).entries.filter((entry) => entry.type === 'docs' && (!id || entry.id === id));
    /** @type {DocsMarkdown} */
    const result = { site: new Map(), plain: new Map() };
    if (!docs.length) {
        return result;
    }
    const input = Object.fromEntries(docs.map((entry) => [entry.id, entry.importPath.slice(1)]));
    // In dev the renderer renders the blocks of the site too: they come from the same modules.
    const dev = isDev();
    const site = withSite || dev;
    const pages = dev
        ? await renderInDev(options, input)
        : await renderPageVariants({
              ...renderOptions(options, input),
              ...(site ? { components: BLOCKS, variants: { plain: null } } : {}),
          });
    for (const entry of docs) {
        const file = normalizePath(resolve(options.root, entry.importPath.slice(1)));
        const page = pages.get('')?.get(file);
        const plain = site ? pages.get('plain')?.get(file) : page;
        if (site && page !== undefined) {
            result.site.set(entry.id, page);
        }
        if (plain !== undefined) {
            result.plain.set(entry.id, `${plain.replace(FRONTMATTER, '').trim()}\n`);
        }
    }
    return result;
}

/**
 * The markdown of every docs page of a site, with its blocks and plain, from one build: kept for `takeDocsMarkdown`.
 * @param {ResolvedOptions} options
 * @returns {Promise<DocsMarkdown>}
 */
export function renderDocs(options) {
    const key = keyOf(options);
    const docs = render(options);
    rendered.set(key, docs);
    docs.catch(() => {
        if (rendered.get(key) === docs) {
            rendered.delete(key);
        }
    });
    return docs;
}

/**
 * The markdown of the docs pages of a site: the one of the last `renderDocs` of the site (the dynamic route renders
 * them while VitePress reads its config), else a build of its own.
 * @param {ResolvedOptions} options
 * @returns {Promise<DocsMarkdown>}
 */
export function lastDocs(options) {
    return rendered.get(keyOf(options)) ?? renderDocs(options);
}

/**
 * The plain markdown of the docs pages, by id: the one of the last `renderDocs` of the site (the build of a site),
 * else a build of its own. The render stays in the cache, for the search of the same build, until `forgetDocs`.
 * @param {ResolvedOptions} options
 * @returns {Promise<Map<string, string>>}
 */
export async function takeDocsMarkdown(options) {
    const docs = rendered.get(keyOf(options));
    return (await (docs ?? render(options, undefined, false))).plain;
}

/**
 * Drops the render of the docs pages of a site from the cache, once its build wrote them: a later build renders them
 * again.
 * @param {ResolvedOptions} options
 */
export function forgetDocs(options) {
    rendered.delete(keyOf(options));
}

/**
 * The markdown of a docs page of the site, with its blocks: in dev, rendered alone when the page is asked (the renderer
 * of the site renders again only the modules that changed); in a build, from the render of all the pages that the
 * dynamic route started.
 * @param {ResolvedOptions} options
 * @param {string} id
 * @returns {Promise<string | undefined>}
 */
export async function docsPage(options, id) {
    return (await (isDev() ? render(options, id) : lastDocs(options))).site.get(id);
}

/**
 * The plain markdown of a docs page (dev: a page, when asked), from the renderer of the site.
 * @param {ResolvedOptions} options
 * @param {string} id
 * @returns {Promise<string | undefined>}
 */
export async function docsMarkdown(options, id) {
    return (await render(options, id, false)).plain.get(id);
}
