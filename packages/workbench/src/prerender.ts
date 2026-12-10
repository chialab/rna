import { LLMS_PLUGIN, type LlmsApi } from '@chialab/vite-plugin-csf-llms';
import { marked } from 'marked';
import type { Plugin } from 'vite';
import { routePath } from './core/routes.ts';
import { prepareHeadings, tocHtml } from './docs/headings.ts';
import { escapeHtml } from './utils.ts';

/**
 * The docs pages for the clients without JavaScript: in a build, the content of every docs page in the shell at its
 * route (`interaction/button/index.html`), with its description and the link to its markdown, from the pages of
 * `@chialab/vite-plugin-csf-llms`. The shell hides it once it is running.
 */
export default function prerenderPlugin(): Plugin {
    let llms: LlmsApi | undefined;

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
        },

        async generateBundle(_, bundle) {
            if (!llms) {
                return;
            }
            const all = await llms.pages();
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
                    // Hidden once the shell is running.
                    '<style>body:has(> wb-app:defined) > .wb-prerender { display: none; }</style>',
                ].join('\n    ');
                const { html, headings } = prepareHeadings(await marked.parse(page.markdown));
                const toc = tocHtml(headings);
                const body = `<div class="wb-prerender"><article>${html}</article>${toc ? `<nav aria-label="On this page">${toc}</nav>` : ''}</div>`;
                // Replacer functions: a `$` of the docs is not a pattern of the replacement.
                shell.source = String(shell.source)
                    .replace('</head>', () => `${head}\n    </head>`)
                    .replace('<wb-app', () => `${body}\n        <wb-app`);
            }
        },
    };
}
