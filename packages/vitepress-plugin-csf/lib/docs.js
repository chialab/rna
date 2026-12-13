import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPageRenderer, renderPageVariants } from '@chialab/vite-plugin-csf/markdown';
import { normalizePath } from 'vite';
import { indexOf, renderOptions, sharedAnalysis } from './options.js';

/**
 * @import { ResolvedOptions } from './options.js'
 */

/**
 * The markdown of the docs pages with the blocks of the site (the content of the pages of the dynamic route), by id.
 * @typedef {Map<string, string>} DocsMarkdown
 */

/** The markdown blocks of the pages of the site (`markdown.js`). */
const BLOCKS = normalizePath(fileURLToPath(new URL('./markdown.js', import.meta.url)));

/** The key of the renders of the docs on `globalThis`. */
const CACHE = Symbol.for('@chialab/vitepress-plugin-csf/docs');

/**
 * The last render of the docs of every site, by its options: the dynamic route renders them while VitePress reads its
 * config, and the pages and the search of the build take them from there instead of rendering them again. On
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
 * The markdown of the pages, with the blocks of the site, from the renderer of the site.
 * @param {ResolvedOptions} options
 * @param {Record<string, string>} input
 */
function renderInDev(options, input) {
    const key = keyOf(options);
    let renderer = renderers.get(key);
    if (!renderer) {
        renderer = createPageRenderer({ ...renderOptions(options, {}), components: BLOCKS });
        renderers.set(key, renderer);
        renderer.catch(() => renderers.delete(key));
    }
    return renderer.then((pages) => pages.render(input));
}

/**
 * The options of the build of the markdown of the docs pages, with the blocks of the site and the analysis of the
 * elements of the site.
 * @param {ResolvedOptions} options
 * @param {Record<string, string>} input
 */
function buildOptions(options, input) {
    const render = renderOptions(options, input);
    return {
        ...render,
        components: BLOCKS,
        plugins: [...(render.plugins ?? []), ...(options.cem ? [sharedAnalysis(options.cem)] : [])],
    };
}

/**
 * The markdown of the docs pages, with the blocks of the site, from one build of the pages.
 * @param {ResolvedOptions} options
 * @param {string} [id] Only the page with this id.
 * @returns {Promise<DocsMarkdown>}
 */
async function render(options, id) {
    const docs = indexOf(options).entries.filter((entry) => entry.type === 'docs' && (!id || entry.id === id));
    /** @type {DocsMarkdown} */
    const result = new Map();
    if (!docs.length) {
        return result;
    }
    const input = Object.fromEntries(docs.map((entry) => [entry.id, entry.importPath.slice(1)]));
    const pages = isDev() ? await renderInDev(options, input) : await renderPageVariants(buildOptions(options, input));
    for (const entry of docs) {
        const page = pages.get('')?.get(normalizePath(resolve(options.root, entry.importPath.slice(1))));
        if (page !== undefined) {
            result.set(entry.id, page);
        }
    }
    return result;
}

/**
 * The markdown of every docs page of a site, from one build: kept for the pages and the search of the build.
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
    return (await (isDev() ? render(options, id) : lastDocs(options))).get(id);
}

/** A line with a tag of a component of the theme (`<Story of="…" />`, `<ArgTypes>`) or of the content for the machines. */
const COMPONENT_LINE = /^\s*<\/?(?:[A-Z][\w.]*|llm-only)(?:\s[^>]*)?\/?>\s*$/;
/** The fence that opens or closes a code block. */
const FENCE = /^\s*(`{3,}|~{3,})/;

/**
 * The markdown of a docs page for the machines, like the one that `vitepress-plugin-llms` writes in a build: with its
 * content for the machines (`<llm-only>`), without the tags of the components of the theme. Outside of the code blocks.
 * @param {string} page The markdown of the page of the site.
 */
export function machineMarkdown(page) {
    /** @type {string | undefined} */
    let fence;
    return page
        .split('\n')
        .filter((line) => {
            const open = line.match(FENCE)?.[1];
            if (open && (!fence || (open[0] === fence[0] && open.length >= fence.length))) {
                fence = fence ? undefined : open;
                return true;
            }
            return fence !== undefined || !COMPONENT_LINE.test(line);
        })
        .join('\n')
        .replace(/\n{3,}/g, '\n\n');
}
