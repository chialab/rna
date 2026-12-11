import { compareTitles } from '@chialab/vite-plugin-csf/toc';
import { LLMS_PLUGIN, type LlmsApi, type LlmsPage } from '@chialab/vite-plugin-csf-llms';
import { marked } from 'marked';
import type { Plugin } from 'vite';
import { routePath } from './core/routes.ts';
import { prepareHeadings, tocHtml } from './docs/headings.ts';
import { escapeHtml } from './utils.ts';

/** Hides the prerendered content once the shell is running. */
const HIDE = '<style>body:has(> wb-app:defined) > .wb-prerender { display: none; }</style>';

/**
 * The links to the docs pages, by section and in the order of the sidebar (a section of a single page with its name is
 * the page): the clients without JavaScript, crawlers among them, reach every page from any page.
 * @param pages The pages in the order of the sidebar.
 * @param base The base URL of the site.
 * @param current The page that shows the links, if any.
 */
function pagesNav(pages: LlmsPage[], base: string, current?: LlmsPage): string {
    const link = (page: LlmsPage, label: string) =>
        `<a href="${escapeHtml(`${base}${routePath(page.entry)}`)}"${page === current ? ' aria-current="page"' : ''}>${escapeHtml(label)}</a>`;
    const sections = new Map<string, LlmsPage[]>();
    for (const page of pages) {
        sections.set(page.section, [...(sections.get(page.section) ?? []), page]);
    }
    const items = [...sections].map(([section, list]) =>
        list.length === 1 && list[0].label === section
            ? `<li>${link(list[0], section)}</li>`
            : `<li>${escapeHtml(section)}<ul>${list.map((page) => `<li>${link(page, page.label)}</li>`).join('')}</ul></li>`
    );
    return items.length ? `<nav aria-label="Pages"><ul>${items.join('')}</ul></nav>` : '';
}

/**
 * The docs pages for the clients without JavaScript: in a build, the content of every docs page in the shell at its
 * route (`interaction/button/index.html`), with its description, the link to its markdown and the links to the other
 * pages, from the pages of `@chialab/vite-plugin-csf-llms`. The home page gets the links to the pages. The shell hides
 * them once it is running.
 */
export interface PrerenderOptions {
    /** The order of the sidebar (`order` of the config). */
    order?: readonly string[];
    /** The tags of the config: the pages with a hidden tag are not listed, as in the sidebar. */
    tags?: Record<string, { hidden?: boolean }>;
}

export default function prerenderPlugin(options: PrerenderOptions = {}): Plugin {
    const order = options.order ?? [];
    let llms: LlmsApi | undefined;
    let base = '/';

    return {
        name: 'workbench-prerender',

        // After the HTML plugin of Vite and the pages of the shell (`pages.ts`), which the prerendered ones start from.
        enforce: 'post',
        apply: 'build',

        applyToEnvironment(environment) {
            return environment.name === 'client';
        },

        configResolved(config) {
            llms = config.plugins.find((plugin) => plugin.name === LLMS_PLUGIN)?.api as LlmsApi | undefined;
            base = config.base;
        },

        async generateBundle(_, bundle) {
            if (!llms) {
                return;
            }
            const all = await llms.pages();
            // The pages that the sidebar lists, in its order: by section, then by title.
            const listed = all
                .filter((page) => !page.entry.tags.some((tag) => options.tags?.[tag]?.hidden))
                .sort(
                    (a, b) =>
                        compareTitles(order, a.section, b.section) || compareTitles(order, a.entry.title, b.entry.title)
                );
            // The home page: the links to the pages.
            const home = bundle['index.html'];
            const homeNav = pagesNav(listed, base);
            if (home?.type === 'asset' && homeNav) {
                home.source = String(home.source)
                    .replace('</head>', () => `${HIDE}\n    </head>`)
                    .replace('<wb-app', () => `<div class="wb-prerender">${homeNav}</div>\n        <wb-app`);
            }
            // The shell at the route of a docs page (`pages.ts`) gets its content, its description and the link to its
            // markdown.
            for (const page of all) {
                const shell = bundle[`${routePath(page.entry)}index.html`];
                if (shell?.type !== 'asset') {
                    continue;
                }
                const head = [
                    `<meta name="description" content="${escapeHtml(page.description)}">`,
                    `<link rel="alternate" type="text/markdown" href="${escapeHtml(llms.url(page))}">`,
                    HIDE,
                ].join('\n    ');
                const { html, headings } = prepareHeadings(await marked.parse(page.markdown));
                const toc = tocHtml(headings);
                const body = `<div class="wb-prerender">${pagesNav(listed, base, page)}<article>${html}</article>${toc ? `<nav aria-label="On this page">${toc}</nav>` : ''}</div>`;
                // Replacer functions: a `$` of the docs is not a pattern of the replacement.
                shell.source = String(shell.source)
                    .replace('</head>', () => `${head}\n    </head>`)
                    .replace('<wb-app', () => `${body}\n        <wb-app`);
            }
        },
    };
}
