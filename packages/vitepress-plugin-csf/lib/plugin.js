import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { literal } from '@chialab/vite-plugin-csf/vite';
import { normalizePath } from 'vite';
import { postcssIsolateStyles } from 'vitepress';
import { docsPage, forgetDocs, isDev, machineMarkdown } from './docs.js';
import { entryPage } from './links.js';
import { indexOf, ROUTE, resolveOptions, SITE_PLUGIN } from './options.js';
import { withPager } from './pager.js';

/**
 * @import { Plugin } from 'vite'
 * @import { ResolvedOptions, SiteOptions } from './options.js'
 */

/** The page of the frame of the stories, from the base URL. */
export const PREVIEW_PAGE = '__csf/preview.html';

const CONFIG_ID = 'virtual:vitepress-plugin-csf/config';
const THEME_ID = 'virtual:vitepress-plugin-csf/theme.css';
const EMPTY_THEME = normalizePath(fileURLToPath(new URL('./preview/empty.css', import.meta.url)));
const PREVIEW_MAIN = normalizePath(fileURLToPath(new URL('./preview/main.js', import.meta.url)));

/**
 * The page of the frame of the stories.
 * @param {string} script
 * @param {string} [style] The URL of its stylesheet.
 */
const previewHtml = (script, style) => `<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Preview</title>
${style ? `        <link rel="stylesheet" href="${style}">\n` : ''}        <script type="module" src="${script}"></script>
    </head>
    <body>
        <div id="vp-csf-preview"></div>
    </body>
</html>
`;

/** The stylesheet of the frame of the stories, in a build. */
const PREVIEW_STYLE = '__csf/preview.css';

/** The stylesheets that Vite writes in the CSS of the bundle: not the ones imported as strings or URLs. */
const BUNDLED_CSS = /\.(?:css|less|sass|scss|styl|stylus|pcss|postcss|sss)$/;
const NOT_BUNDLED_CSS = /[?&](?:inline|raw|url|direct)(?:[&=]|$)/;

/** The placeholders of the assets in the CSS of Vite, before it renders the chunks. */
const ASSET_URL = /__VITE_ASSET__([\w$]{22})(?:_[a-f\d]{24})?__/g;

/** The rules that must come first in a stylesheet. */
const LEADING_RULES = /@(?:charset|import)\s[^;{]*;/g;

/**
 * The CSS of the modules that a module imports, also later, in the order in which they run: the CSS of the frame of
 * the stories. VitePress writes the CSS of the whole site in one file (no `cssCodeSplit`), with the styles of its
 * theme, which the frame does not have; the chunks of the frame can be shared with the theme, its modules are not.
 * @param {(id: string) => import('vite').Rollup.ModuleInfo | null} moduleInfo
 * @param {string} entry
 * @param {Map<string, string>} styles The CSS of the modules, by id.
 */
function moduleStyles(moduleInfo, entry, styles) {
    /** @type {Set<string>} */
    const visited = new Set();
    /** @type {Set<string>} */
    const later = new Set();
    /** @type {string[]} */
    const css = [];
    /** @param {string} id */
    const collect = (id) => {
        if (visited.has(id)) {
            return;
        }
        const info = moduleInfo(id);
        if (!info) {
            return;
        }
        visited.add(id);
        info.importedIds.forEach(collect);
        for (const imported of info.dynamicallyImportedIds) {
            later.add(imported);
        }
        const style = styles.get(id);
        if (style !== undefined) {
            css.push(style);
        }
    };
    collect(entry);
    for (const id of later) {
        collect(id);
    }
    return css.join('\n');
}

/** The placeholder of a docs page in the dynamic route (`docsPlaceholder` of `route.js`). */
const DOCS_PLACEHOLDER = /<!-- @csf-docs (\{.*?\}) -->/;

/** The content of a page for the machines only: `vitepress-plugin-llms` writes it in the markdown of the page. */
const LLM_ONLY = /\n?<llm-only>[\s\S]*?<\/llm-only>\n?/g;

/** The config files of PostCSS that Vite loads when `css.postcss` is not given inline. */
const POSTCSS_CONFIGS = [
    'postcss.config.js',
    'postcss.config.cjs',
    'postcss.config.mjs',
    'postcss.config.ts',
    'postcss.config.cts',
    'postcss.config.mts',
    '.postcssrc',
    '.postcssrc.json',
    '.postcssrc.js',
    '.postcssrc.cjs',
    '.postcssrc.mjs',
    '.postcssrc.ts',
];

/**
 * The PostCSS options that keep the styles of the docs of VitePress out of the stories rendered in the page (the
 * `vp-raw` class), unless the project has a config of PostCSS of its own: then the plugin is left to it.
 * @param {import('vite').UserConfig} config
 * @param {string} root
 * @returns {import('vite').CSSOptions['postcss']}
 */
function isolateStyles(config, root) {
    const postcss = config.css?.postcss;
    if (typeof postcss === 'string' || (!postcss && POSTCSS_CONFIGS.some((file) => existsSync(resolve(root, file))))) {
        return undefined;
    }
    // A cast: VitePress and Vite can have their own copies of the types of PostCSS.
    return { plugins: [/** @type {any} */ (postcssIsolateStyles())] };
}

/** The name of the plugin of `vitepress-plugin-llms`, which reads the pages after this one. */
const LLMS_PLUGIN = 'vitepress-plugin-llms';

/**
 * The docs pages of the dynamic route, filled when VitePress compiles them (after the plugin of its dynamic routes
 * loads them, before its plugin compiles the markdown), and the assets of their markdown. Their content for the
 * machines (`<llm-only>`) is left to `vitepress-plugin-llms`, after this plugin in the plugins of the site; without it,
 * it is left out.
 * @param {ResolvedOptions} options
 * @returns {Plugin}
 */
const pagesPlugin = (options) => {
    let llms = false;
    return {
        name: 'vitepress-plugin-csf:pages',

        enforce: 'pre',

        configResolved(config) {
            llms = config.plugins.some((plugin) => plugin.name === LLMS_PLUGIN);
        },

        resolveId: {
            filter: { id: /^\/[^/@]/ },
            handler(id, importer) {
                // The markdown of a page, rendered from the root of the project, links its assets from there (the URLs of
                // the dev server of the markdown): they are found there when the site does not have them.
                if (!importer?.endsWith('.md')) {
                    return;
                }
                const path = id.split(/[?#]/)[0] ?? id;
                const { root, publicDir } = this.environment.config;
                const file = resolve(options.root, path.slice(1));
                if (
                    existsSync(file) &&
                    !existsSync(resolve(root, path.slice(1))) &&
                    !(publicDir && existsSync(resolve(publicDir, path.slice(1))))
                ) {
                    return `${normalizePath(file)}${id.slice(path.length)}`;
                }
            },
        },

        transform: {
            filter: { id: /\.md$/, code: '<!-- @csf-docs ' },
            async handler(code) {
                const match = code.match(DOCS_PLACEHOLDER);
                if (!match) {
                    return;
                }
                const { id, pager } = JSON.parse(/** @type {string} */ (match[1]));
                const page = (await docsPage(options, id)) ?? '';
                const markdown = withPager(llms ? page : page.replace(LLM_ONLY, '\n'), pager);
                // The front matter of the page goes first, after the parameters that the plugin of the dynamic routes
                // put in front of the content.
                const start = code.indexOf('__VP_PARAMS_END__');
                const head = start === -1 ? '' : code.slice(0, start + '__VP_PARAMS_END__'.length);
                const rest = code.slice(head.length).replace(match[0], () => '');
                const frontmatter = markdown.match(/^---\n[\s\S]*?\n---\n/)?.[0] ?? '';
                return {
                    code: `${head}${frontmatter}${rest.trim() ? `${rest}\n` : ''}${markdown.slice(frontmatter.length)}`,
                    map: null,
                };
            },
        },
    };
};

/**
 * CSF and MDX in a VitePress site, as plugins of its Vite. The stories, their index and their preview are the ones of
 * the plugin of `@chialab/vite-plugin-csf` of the config (the Vite config of the project, which the config of VitePress
 * extends), with the analysis of the elements of `@chialab/vite-plugin-cem`. They add:
 * - `virtual:vitepress-plugin-csf/config`: what the site shows, with its defaults, and the route of the pages;
 * - `virtual:vitepress-plugin-csf/theme.css`: the stylesheet of the stories;
 * - the page of the frame of the stories (`__csf/preview.html`);
 * - the docs pages of the dynamic route, with their content for `vitepress-plugin-llms` (`<llm-only>`).
 * @param {SiteOptions} [site]
 * @returns {Plugin[]}
 */
export default function vitepressPlugins(site = {}) {
    /**
     * The options, with the ones of the stories once the config is known.
     * @type {ResolvedOptions}
     */
    const options = /** @type {ResolvedOptions} */ ({ route: site.route ?? ROUTE });
    /** @type {string | undefined} */
    let preview;
    /** The CSS of the modules of the client, by id, in a build: for the stylesheet of the frame. @type {Map<string, string>} */
    const styles = new Map();
    /** The markdown of a page in the dev server: `<route><page>.md` (`<route><title>.md` for `<route><title>/`). */
    const markdownPage = new RegExp(`^${options.route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(.+)\\.md$`);
    /**
     * The id of the docs page of a markdown page in the dev server.
     * @param {string} path
     */
    const docsOfMarkdown = (path) => {
        const page = path.match(markdownPage)?.[1];
        return page
            ? indexOf(options).entries.find(
                  (entry) => entry.type === 'docs' && [page, `${page}/index`, `${page}index`].includes(entryPage(entry))
              )?.id
            : undefined;
    };

    return [
        {
            name: SITE_PLUGIN,

            /** The options of the site, for its dynamic route (`@chialab/vitepress-plugin-csf/paths`). */
            api: { site },

            config: {
                // Before the other hooks of the plugins of the site, which read the options.
                order: 'pre',
                handler(config) {
                    Object.assign(options, resolveOptions(config, site));
                },
            },
        },
        pagesPlugin(options),
        {
            name: 'vitepress-plugin-csf',

            config(config = {}) {
                // An alias and not a virtual module: CSS `@import` resolves it too.
                return {
                    css: { postcss: isolateStyles(config, config.root ? resolve(config.root) : options.root) },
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
                        // The project annotations are imported through a virtual module, which the dev server does not
                        // scan: their dependencies (decorators, loaders) would be found late, and the page reloaded.
                        entries: options.project ? [normalizePath(resolve(options.root, options.project))] : [],
                        // The theme and the frame import the modules of the plugins.
                        exclude: ['@chialab/vitepress-plugin-csf'],
                        // Dependencies of the theme and of the frame, not of the project; axe, markdown-it and Shiki are
                        // loaded on demand, which the dev server would find late and reload the page for.
                        include: [
                            'axe-core',
                            'markdown-it',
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
                filter: { id: new RegExp(`^${CONFIG_ID}$`) },
                handler: (id) => `\0${id}`,
            },

            load: {
                filter: { id: new RegExp(`^\0${CONFIG_ID}$`) },
                handler() {
                    const { order, tags, viewports, visions, globalTypes, globalParams, tools, route } = options;
                    return Object.entries({ order, tags, viewports, visions, globalTypes, globalParams, tools, route })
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
                    if (request.url?.startsWith(`${base}@localSearchIndex`)) {
                        // The local search of VitePress loads its index as `@localSearchIndex<locale>?v=<n>`, which Vite
                        // caches for a year as a versioned dependency, and `n` starts again from 1 with every server:
                        // the browser would keep the index of the first server it saw.
                        const setHeader = response.setHeader.bind(response);
                        response.setHeader = (name, value) =>
                            setHeader(name, name.toLowerCase() === 'cache-control' ? 'no-cache' : value);
                    }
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
                        // The markdown of a docs page (`<route><title>.md`), which `vitepress-plugin-llms` writes only in a
                        // build: rendered when it is asked. Not when the client of VitePress imports the page as a module.
                        const asModule = request.headers['sec-fetch-dest'] === 'script' || pathname !== request.url;
                        const page = isDev() && !asModule ? docsOfMarkdown(`/${path}`) : undefined;
                        const markdown = page ? await docsPage(options, page) : undefined;
                        if (markdown !== undefined) {
                            response.setHeader('Content-Type', 'text/markdown; charset=utf-8');
                            response.end(machineMarkdown(markdown));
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
                }
            },

            transform: {
                filter: { id: { include: BUNDLED_CSS, exclude: NOT_BUNDLED_CSS } },
                handler(code, id) {
                    // After the CSS plugin of Vite, which compiles them, before it moves them to the CSS of the bundle.
                    if (this.environment.config.consumer === 'client' && this.environment.mode === 'build') {
                        styles.set(id, code);
                    }
                },
            },

            generateBundle: {
                // After the styles of the bundle are written.
                order: 'post',
                async handler(_, bundle) {
                    if (this.environment.config.consumer === 'server' && this.environment.mode === 'build') {
                        // The server, built after the client, has compiled its pages with the render too: the next
                        // build renders them again.
                        forgetDocs(options);
                        return;
                    }
                    if (!preview) {
                        return;
                    }
                    const { base } = this.environment.config;
                    const fileName = this.getFileName(preview);
                    const entry =
                        /** @type {import('vite').Rollup.OutputChunk} */ (bundle[fileName]).facadeModuleId ??
                        PREVIEW_MAIN;
                    let css = moduleStyles((id) => this.getModuleInfo(id), entry, styles).replace(
                        ASSET_URL,
                        (_, referenceId) => `${base}${this.getFileName(referenceId)}`
                    );
                    const leading = css.match(LEADING_RULES) ?? [];
                    css = [...new Set(leading), css.replace(LEADING_RULES, '')].join('\n');
                    if (css.trim()) {
                        this.emitFile({ type: 'asset', fileName: PREVIEW_STYLE, source: css });
                    }
                    this.emitFile({
                        type: 'asset',
                        fileName: PREVIEW_PAGE,
                        source: previewHtml(`${base}${fileName}`, css.trim() ? `${base}${PREVIEW_STYLE}` : undefined),
                    });
                    preview = undefined;
                    styles.clear();
                },
            },
        },
    ];
}
