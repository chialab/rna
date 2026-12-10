import { resolve } from 'node:path';
import { MARKDOWN_PLUGIN } from '@chialab/vite-plugin-csf/markdown';
import { buildIndex } from '@chialab/vite-plugin-csf/vite';

/**
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { MarkdownApi } from '@chialab/vite-plugin-csf/markdown'
 * @import { Plugin } from 'vite'
 */

/**
 * @typedef {Object} LlmsOptions
 * @property {string[]} docs Globs of the MDX pages, relative to the Vite root.
 * @property {string} title Title of the site, of `llms.txt` and of `llms-full.txt`.
 * @property {string} [site] Origin of the published site (`https://example.com`), for the absolute URLs of `llms.txt`.
 * Without it the URLs start from the base URL.
 * @property {string} [summary] Summary of the site in `llms.txt`, under the title.
 * @property {(url: (path: string) => string) => string} [sections] Markdown sections of `llms.txt` before the list of
 * the pages (a `## Skill` with its links…). It gets the function that makes the path of a file of the site an
 * absolute URL.
 */

/**
 * A docs page, with its markdown.
 * @typedef {Object} LlmsPage
 * @property {IndexEntry} entry
 * @property {string} section The first segment of the title.
 * @property {string} label The rest of the title.
 * @property {string} description
 * @property {string} markdown
 */

/**
 * @typedef {Object} LlmsApi
 * @property {() => Promise<LlmsPage[]>} pages The docs pages, with their markdown; the ones that cannot be rendered are
 * left out.
 * @property {(page: LlmsPage) => string} url The absolute URL of the markdown of a page.
 */

/** Name of the plugin that has the `api` (`LlmsApi`), for the other plugins to find it. */
export const LLMS_PLUGIN = 'vite-plugin-csf-llms';

const FRONTMATTER = /^---\n[\s\S]*?\n---\n/;

/**
 * The description of a page: its first line in bold (`**A button.**`), or its first paragraph.
 * @param {string} markdown
 * @returns {string}
 */
export function describePage(markdown) {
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
 * The path of the markdown of a page, from the base URL.
 * @param {LlmsPage} page
 */
const markdownPath = (page) => `docs/${page.entry.id}.md`;

/**
 * The files of the pages, by their path from the base URL: `docs/<id>.md` for every page, `llms.txt` and
 * `llms-full.txt` (https://llmstxt.org).
 * @param {LlmsPage[]} pages
 * @param {Pick<LlmsOptions, 'title' | 'summary' | 'sections'>} options
 * @param {(path: string) => string} url The absolute URL of a file of the site.
 * @returns {Map<string, string>}
 */
export function llmsFiles(pages, { title, summary, sections }, url) {
    /** @type {Map<string, string>} */
    const out = new Map();
    for (const page of pages) {
        out.set(markdownPath(page), `${page.markdown}\n`);
    }
    const extra = sections?.(url).trim();
    const lines = [
        `# ${title}`,
        '',
        ...(summary ? [`> ${summary}`, ''] : []),
        'Every page is available as markdown (`docs/<id>.md`). The complete documentation is in one file at',
        '`llms-full.txt`.',
        ...(extra ? ['', extra] : []),
    ];
    for (const [section, items] of Map.groupBy(pages, (page) => page.section)) {
        lines.push('', `## ${section}`, '');
        for (const page of items) {
            const description = page.description ? `: ${page.description}` : '';
            lines.push(`- [${page.label}](${url(markdownPath(page))})${description}`);
        }
    }
    out.set('llms.txt', `${lines.join('\n')}\n`);
    out.set(
        'llms-full.txt',
        `${[`# ${title}`, ...pages.map((page) => `<!-- ${page.entry.title} · ${url(markdownPath(page))} -->\n\n${page.markdown}`)].join('\n\n')}\n`
    );
    return out;
}

/**
 * The docs for the machines, from the markdown of the MDX pages (`@chialab/vite-plugin-csf/markdown`, which the
 * config must have):
 * - `docs/<id>.md`: the markdown of every page;
 * - `llms.txt` and `llms-full.txt` (https://llmstxt.org).
 * In dev the files are rendered when asked; in a build they are emitted with the client.
 * @param {LlmsOptions} options
 * @returns {Plugin & { api: LlmsApi }}
 */
export default function llmsPlugin(options) {
    let root = process.cwd();
    let base = '/';
    /** @type {MarkdownApi | undefined} */
    let markdown;

    // The origin without its trailing slashes (no regular expression: linear on any input).
    let site = options.site ?? '';
    while (site.endsWith('/')) {
        site = site.slice(0, -1);
    }
    /** @param {string} path */
    const url = (path) => `${site}${base}${path.replace(/^\/+/, '')}`;

    /** The docs entries of the globs. */
    const docsEntries = () => buildIndex(root, options.docs).entries.filter((entry) => entry.type === 'docs');

    /**
     * The pages of the given docs entries, in order; the ones that cannot be rendered are left out.
     * @param {IndexEntry[]} entries
     * @returns {Promise<LlmsPage[]>}
     */
    const render = async (entries) => {
        if (!markdown) {
            throw new Error('The markdown of the pages needs the plugin of `@chialab/vite-plugin-csf/markdown`.');
        }
        const rendered = await markdown.render(entries.map((entry) => resolve(root, entry.importPath.slice(1))));
        return entries.flatMap((entry, index) => {
            const page = rendered[index];
            if (page === undefined) {
                console.warn(`[csf-llms] Unable to render ${entry.importPath}.`);
                return [];
            }
            const body = page.replace(FRONTMATTER, '').trim();
            const [section = entry.title, ...rest] = entry.title.split('/').map((part) => part.trim());
            return [
                { entry, section, label: rest.join(' / ') || section, description: describePage(body), markdown: body },
            ];
        });
    };

    return {
        name: LLMS_PLUGIN,

        // After the plugins that emit the pages, which may check them first.
        enforce: 'post',

        api: {
            pages: () => render(docsEntries()),
            url: (page) => url(markdownPath(page)),
        },

        applyToEnvironment(environment) {
            return environment.name === 'client';
        },

        configResolved(config) {
            root = config.root;
            base = config.base.endsWith('/') ? config.base : `${config.base}/`;
            markdown = /** @type {{ api?: MarkdownApi } | undefined} */ (
                config.plugins.find((plugin) => plugin.name === MARKDOWN_PLUGIN)
            )?.api;
        },

        configureServer(server) {
            server.middlewares.use(async (request, response, next) => {
                /** @type {string} */
                let pathname;
                try {
                    pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
                } catch {
                    // A malformed URL (`/foo%`, `//[`) is not a file of the docs: Vite answers it.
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
                    const entries = docsEntries().filter((entry) => !id || entry.id === id);
                    const content = entries.length
                        ? llmsFiles(await render(entries), options, url).get(path)
                        : undefined;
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

        async generateBundle() {
            for (const [fileName, source] of llmsFiles(await render(docsEntries()), options, url)) {
                this.emitFile({ type: 'asset', fileName, source });
            }
        },
    };
}
