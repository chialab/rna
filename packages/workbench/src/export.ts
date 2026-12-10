import { resolve } from 'node:path';
import type { IndexEntry } from '@chialab/vite-plugin-csf';
import { MARKDOWN_PLUGIN, type MarkdownApi } from '@chialab/vite-plugin-csf-markdown';
import { marked } from 'marked';
import type { Plugin } from 'vite';
import { groupBy } from './core/group.ts';
import { routePath } from './core/routes.ts';
import { prepareHeadings, tocHtml } from './docs/headings.ts';
import { INDEXER_PLUGIN, type IndexerApi } from './indexer.ts';
import { escapeHtml } from './utils.ts';

export interface ExportOptions {
    /**
     * Origin of the published site (`https://example.com`), for the absolute URLs of `llms.txt`. Without it the URLs
     * start from the base URL.
     */
    site?: string;
    /** Summary of the site in `llms.txt`, under the title. */
    summary?: string;
    /**
     * Markdown sections of `llms.txt` before the list of the pages (a `## Skill` with its links…). It gets the function
     * that makes the path of a file of the site an absolute URL.
     */
    sections?: (url: (path: string) => string) => string;
}

interface PagesExportOptions extends ExportOptions {
    /** Title of the site, of `llms.txt` and of `llms-full.txt`. */
    title: string;
}

interface Page {
    entry: IndexEntry;
    section: string;
    label: string;
    description: string;
    markdown: string;
}

const FRONTMATTER = /^---\n[\s\S]*?\n---\n/;

/** The description of a page: its first line in bold (`**A button.**`), or its first paragraph. */
export function describePage(markdown: string): string {
    const bold = markdown.match(/^\*\*(.+?)\*\*\s*$/m)?.[1];
    if (bold) {
        return bold;
    }
    const paragraph = markdown
        .split(/\n{2,}/)
        .map((chunk) => chunk.trim())
        .find((chunk) => chunk && !/^(#|```|<|\||import )/.test(chunk));
    return (paragraph ?? '').replace(/\s+/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}

/**
 * The docs for the machines and for the clients without JavaScript, from the markdown of the MDX pages
 * (`@chialab/vite-plugin-csf-markdown`):
 * - `docs/<id>.md`: the markdown of every page,
 * - `llms.txt` and `llms-full.txt` (https://llmstxt.org),
 * - in a build, the content of every docs page in the shell at its route (`interaction/button/index.html`), with its
 *   description and the link to its markdown. The shell hides it once it is running.
 * In dev the files are rendered when asked; in a build they are emitted with the pages.
 */
export default function exportPlugin(options: PagesExportOptions): Plugin {
    let root = process.cwd();
    let base = '/';
    let markdown: MarkdownApi | undefined;
    let indexer: IndexerApi | undefined;

    /** The pages of the given docs entries, in order; the ones that cannot be rendered are left out. */
    const render = async (entries: IndexEntry[]): Promise<Page[]> => {
        if (!markdown) {
            throw new Error('The markdown of the pages needs `@chialab/vite-plugin-csf-markdown`.');
        }
        const rendered = await markdown.render(entries.map((entry) => resolve(root, entry.importPath.slice(1))));
        return entries.flatMap((entry, index) => {
            const page = rendered[index];
            if (page === undefined) {
                console.warn(`[workbench] Unable to export ${entry.importPath}.`);
                return [];
            }
            const body = page.replace(FRONTMATTER, '').trim();
            const [section = entry.title, ...rest] = entry.title.split('/').map((part) => part.trim());
            return [
                { entry, section, label: rest.join(' / ') || section, description: describePage(body), markdown: body },
            ];
        });
    };

    // The origin without its trailing slashes (no regular expression: linear on any input).
    let site = options.site ?? '';
    while (site.endsWith('/')) {
        site = site.slice(0, -1);
    }
    /** The absolute URL of a file of the site. */
    const url = (path: string) => `${site}${base}${path.replace(/^\/+/, '')}`;
    const markdownPath = (page: Page) => `docs/${page.entry.id}.md`;

    const files = (all: Page[]): Map<string, string> => {
        const out = new Map<string, string>();
        for (const page of all) {
            out.set(markdownPath(page), `${page.markdown}\n`);
        }
        const extra = options.sections?.(url).trim();
        const lines = [
            `# ${options.title}`,
            '',
            ...(options.summary ? [`> ${options.summary}`, ''] : []),
            'Every page is available as markdown (`docs/<id>.md`). The complete documentation is in one file at',
            '`llms-full.txt`.',
            ...(extra ? ['', extra] : []),
        ];
        for (const [section, items] of groupBy(all, (page) => page.section)) {
            lines.push('', `## ${section}`, '');
            for (const page of items) {
                const description = page.description ? `: ${page.description}` : '';
                lines.push(`- [${page.label}](${url(markdownPath(page))})${description}`);
            }
        }
        out.set('llms.txt', `${lines.join('\n')}\n`);
        out.set(
            'llms-full.txt',
            `${[
                `# ${options.title}`,
                ...all.map((page) => `<!-- ${page.entry.title} · ${url(markdownPath(page))} -->\n\n${page.markdown}`),
            ].join('\n\n')}\n`
        );
        return out;
    };

    return {
        name: 'workbench-export',

        // After the HTML plugin of Vite and the pages of the shell (`pages.ts`), which the prerendered ones start from.
        enforce: 'post',

        applyToEnvironment(environment) {
            return environment.name === 'client';
        },

        configResolved(config) {
            root = config.root;
            base = config.base.endsWith('/') ? config.base : `${config.base}/`;
            markdown = config.plugins.find((plugin) => plugin.name === MARKDOWN_PLUGIN)?.api as MarkdownApi | undefined;
            indexer = config.plugins.find((plugin) => plugin.name === INDEXER_PLUGIN)?.api as IndexerApi | undefined;
        },

        configureServer(server) {
            server.middlewares.use(async (request, response, next) => {
                let pathname: string;
                try {
                    pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
                } catch {
                    // A malformed URL (`/foo%`, `//[`) is not a file of the export: Vite answers it.
                    next();
                    return;
                }
                const path = pathname.startsWith(base) ? pathname.slice(base.length) : '';
                const id = path.match(/^docs\/([^/]+)\.md$/)?.[1];
                if (!(id || path === 'llms.txt' || path === 'llms-full.txt')) {
                    next();
                    return;
                }
                try {
                    // Only the page asked for: `llms.txt` and `llms-full.txt` need them all.
                    const entries = (indexer?.docsIndex() ?? []).filter((entry) => !id || entry.id === id);
                    const content = entries.length ? files(await render(entries)).get(path) : undefined;
                    if (content === undefined) {
                        next();
                        return;
                    }
                    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
                    response.end(content);
                } catch (error) {
                    next(error);
                }
            });
        },

        async generateBundle(_, bundle) {
            const all = await render(indexer?.docsIndex() ?? []);
            for (const [fileName, source] of files(all)) {
                this.emitFile({ type: 'asset', fileName, source });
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
                    `<link rel="alternate" type="text/markdown" href="${escapeHtml(url(markdownPath(page)))}">`,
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
