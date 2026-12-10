import { readFileSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSF_PLUGIN, type CsfApi } from '@chialab/vite-plugin-csf/vite';
import { type Connect, normalizePath, type Plugin, searchForWorkspaceRoot } from 'vite';
import { iframeTarget, routePath, WORKBENCH_PATH } from './core/routes.ts';
import { pageTitle } from './core/title.ts';
import { INDEXER_PLUGIN, type IndexerApi } from './indexer.ts';
import { escapeHtml } from './utils.ts';

export { WORKBENCH_PATH };

/** Directory of the pages of the workbench (`index.html`, `preview/`, `docs/`), in the package. */
export const APP_DIR: string = dirname(fileURLToPath(import.meta.url));

/** The pages of the workbench, from `APP_DIR`: the shell, the preview and the docs. */
const PAGES = ['index.html', 'preview/preview.html', 'docs/docs.html'];
const SHELL = 'index.html';

export interface PagesOptions {
    /** Title of the site. */
    title: string;
}

/** The shell with the title of an entry, as the shell sets it once loaded. */
export const shellPage = (html: string, title: string): string =>
    html.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`);

/** The URL of a file of the package for Vite, wherever the package is installed: `/@fs/` and its absolute path. */
const fsUrl = (file: string) => `/@fs/${normalizePath(file).replace(/^\//, '')}`;

/**
 * The source of a page of the workbench: its relative URLs (its script, its stylesheet) point to the files of the
 * package, so that the page can be served at any path.
 */
export function pageSource(page: string): string {
    const dir = resolve(APP_DIR, dirname(page));
    return readFileSync(resolve(APP_DIR, page), 'utf8').replace(
        /(\s(?:src|href)=")\.\/([^"]*)"/g,
        (_, attribute: string, path: string) => `${attribute}${fsUrl(resolve(dir, path))}"`
    );
}

/**
 * The pages of the workbench are served at a fixed path from the base URL, `workbench/` (`workbench/preview/preview.html`),
 * wherever the package is installed: in dev a middleware serves them, the build emits them there (they are entries of
 * the build at that path from the Vite root, with the source of the files of the package).
 *
 * The shell is the page of every route (`core/routes.ts`): the base URL (the home page) and the path of every entry
 * (`interaction/button/with-icon/`). In dev the middleware serves it to every page navigation outside of the pages of
 * the workbench, and the shell tells the unknown paths; the build emits it at each route, with the title of the entry,
 * since a static host does not rewrite paths. `iframe.html` (the preview URL of Storybook) sends to the preview or to
 * the docs page, and the Storybook URLs of the shell (`/?path=/story/...`) are turned into routes by the shell. The
 * build also emits a `404.html`.
 */
export default function pagesPlugin(options: PagesOptions): Plugin[] {
    let root = process.cwd();
    let base = '/';
    let csf: CsfApi | undefined;
    let indexer: IndexerApi | undefined;
    /** The id of a page for Vite: its path from the root, as if it were a file of the project. */
    const pageId = (page: string) => normalizePath(resolve(root, WORKBENCH_PATH, page));
    const pageOf = (id: string) => PAGES.find((page) => pageId(page) === id);

    return [
        {
            name: 'workbench-pages',

            // Before the resolution of Vite, which would look for the pages in the project.
            enforce: 'pre',

            config(config) {
                root = resolve(config.root ?? process.cwd());
                return {
                    // The pages and the routes are joined to the base URL: it ends with a slash, as the directory of
                    // the site (`/foo` is `/foo/`). Empty and relative ones are left to Vite.
                    ...(config.base && !config.base.startsWith('.') && !config.base.endsWith('/')
                        ? { base: `${config.base}/` }
                        : {}),
                    environments: {
                        client: {
                            build: {
                                // Here and not in `build`: other environments would inherit them.
                                rolldownOptions: { input: PAGES.map(pageId) },
                            },
                        },
                    },
                    // The files of the pages, wherever the package is installed.
                    server: { fs: { allow: [searchForWorkspaceRoot(root), APP_DIR] } },
                };
            },

            configResolved(config) {
                root = config.root;
                base = config.base;
                csf = config.plugins.find((plugin) => plugin.name === CSF_PLUGIN)?.api as CsfApi | undefined;
                indexer = config.plugins.find((plugin) => plugin.name === INDEXER_PLUGIN)?.api as
                    | IndexerApi
                    | undefined;
                if (config.command === 'build' && !base.startsWith('/')) {
                    // The shell is emitted at many depths: its assets must not be relative to it.
                    throw new Error(`The workbench needs an absolute base URL, not "${base}".`);
                }
            },

            resolveId(id) {
                return pageOf(normalizePath(id)) ? normalizePath(id) : undefined;
            },

            load(id) {
                const page = pageOf(id);
                return page ? pageSource(page) : undefined;
            },

            configureServer(server) {
                // The URL of the requests before the middlewares of Vite, which rewrite it (the base URL, the HTML
                // fallback of an SPA).
                const urls = new WeakMap<Connect.IncomingMessage, string | undefined>();
                server.middlewares.use((request, _, next) => {
                    urls.set(request, request.url);
                    next();
                });
                const middleware: Connect.NextHandleFunction = async (request, response, next) => {
                    let url: URL;
                    try {
                        url = new URL(urls.get(request) ?? '/', 'http://localhost');
                    } catch {
                        // A malformed URL (`//[`) is not a page of the workbench: Vite answers it.
                        next();
                        return;
                    }
                    const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : undefined;
                    if (path === 'iframe.html') {
                        response.statusCode = 302;
                        response.setHeader('Location', iframeTarget(url.search, base));
                        response.end();
                        return;
                    }
                    if (path === undefined) {
                        next();
                        return;
                    }
                    const page = PAGES.find((item) => path === `${WORKBENCH_PATH}${item}`);
                    if (!page) {
                        const navigation = request.method === 'GET' && request.headers.accept?.includes('text/html');
                        if (!navigation || path.startsWith(WORKBENCH_PATH) || path.startsWith('@')) {
                            next();
                            return;
                        }
                        if (!(path === '' || path.endsWith('/'))) {
                            // A path without the trailing slash, as a static host does: to the directory of the route.
                            if (/\.[^/]*$/.test(path)) {
                                next();
                                return;
                            }
                            response.statusCode = 301;
                            response.setHeader('Location', `${base}${path}/${url.search}`);
                            response.end();
                            return;
                        }
                    }
                    try {
                        const file = page ?? SHELL;
                        const html = await server.transformIndexHtml(
                            `${base}${WORKBENCH_PATH}${file}`,
                            pageSource(file),
                            request.originalUrl
                        );
                        response.setHeader('Content-Type', 'text/html');
                        response.end(html);
                    } catch (error) {
                        next(error);
                    }
                };
                // After the middlewares of Vite (the proxy, the public directory, the files of the project): the pages
                // are for the requests that none of them serves.
                return () => {
                    server.middlewares.use(middleware);
                };
            },
        },
        {
            name: 'workbench-static',

            // After the HTML plugin of Vite, which emits the pages.
            enforce: 'post',

            applyToEnvironment(environment) {
                return environment.name === 'client';
            },

            generateBundle(_, bundle) {
                const title = escapeHtml(options.title);
                const page = (body: string, script = '') =>
                    `<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${title}</title>\n${script ? `<script>${script}</script>\n` : ''}${body}\n`;

                // The shell, at every route: the build emitted it at its path from the root.
                const shellFile = posix.join(WORKBENCH_PATH, SHELL);
                const shell = bundle[shellFile];
                if (shell?.type === 'asset') {
                    const html = String(shell.source);
                    delete bundle[shellFile];
                    this.emitFile({ type: 'asset', fileName: 'index.html', source: html });
                    const routes = new Map<string, string>();
                    for (const entry of [...(csf?.index().entries ?? []), ...(indexer?.docsIndex() ?? [])]) {
                        const route = routePath(entry);
                        const other = routes.get(route);
                        if (other !== undefined || route.startsWith(WORKBENCH_PATH) || route.startsWith('assets/')) {
                            this.error(
                                `"${entry.id}" has the same path as ${other ? `"${other}"` : 'the files of the workbench'}: ${route}`
                            );
                        }
                        routes.set(route, entry.id);
                        this.emitFile({
                            type: 'asset',
                            fileName: `${route}index.html`,
                            source: shellPage(html, pageTitle(entry, options.title)),
                        });
                    }
                }

                this.emitFile({
                    type: 'asset',
                    fileName: 'iframe.html',
                    source: page(
                        `<noscript><a href="./">${title}</a></noscript>`,
                        `location.replace((new URLSearchParams(location.search).get('viewMode') === 'docs' ? ${JSON.stringify(iframeTarget('?viewMode=docs', './').split('?')[0])} : ${JSON.stringify(iframeTarget('', './'))}) + location.search)`
                    ),
                });
                this.emitFile({
                    type: 'asset',
                    fileName: '404.html',
                    source: page(
                        `<main style="font: 16px/1.5 system-ui, sans-serif; max-width: 28rem; margin: 20vh auto; padding: 0 1.5rem; text-align: center"><p style="font-size: 12px; letter-spacing: .05em; color: #a1a1aa; margin: 0">404</p><h1 style="margin: .25rem 0 .5rem; font-size: 1.25rem">Page not found</h1><p style="color: #52525b; margin: 0 0 1.5rem">This page does not exist.</p><a href="${escapeHtml(base)}" style="color: #18181b">Go to the ${title}</a></main>`
                    ),
                });
            },
        },
    ];
}
