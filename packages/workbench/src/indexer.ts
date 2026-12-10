import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { toId } from '@chialab/vite-plugin-csf';
import { parseCsf, toImportPath } from '@chialab/vite-plugin-csf/vite';
import { globSync } from 'tinyglobby';
import type { Plugin } from 'vite';
import type { DocsEntry } from './core/entry.ts';
import { literal } from './utils.ts';

export interface ParsedMdx {
    /** `<Meta title="..." />` */
    title?: string;
    /** Import specifier of the stories module of `<Meta of={Stories} />`. */
    of?: string;
    /** Import specifiers of every `import * as X from '...'` namespace. */
    namespaces: Record<string, string>;
    /** `<Meta tags={['...']} />` */
    tags: string[];
}

/**
 * Read the `<Meta>` block and the namespace imports of an MDX page, without compiling it: `<Meta of={Stories} />` or
 * `<Meta title="Home" />`, on one or more lines.
 */
export function parseMdx(code: string): ParsedMdx {
    // Code fences can contain JSX or imports: they are not part of the page. A fence ends at a fence of the same
    // character, at least as long (a fence of four backticks can show one of three), or at the end of the page.
    const source = code.replace(/^ {0,3}(([`~])\2{2,})[\s\S]*?(?:^ {0,3}\1\2*[ \t]*$|(?![\s\S]))/gm, '');
    const namespaces: Record<string, string> = {};
    for (const match of source.matchAll(/^import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/gm)) {
        namespaces[match[1] as string] = match[2] as string;
    }

    // A `>` in the value of an attribute (`title="A > B"`) does not end the tag.
    const attributes = source.match(/<Meta\b((?:[^>"'{]|"[^"]*"|'[^']*'|\{[^}]*\})*)>/)?.[1] ?? '';
    const of = attributes.match(/\bof=\{\s*(\w+)\s*\}/)?.[1];
    const title = attributes.match(/\btitle=(?:"([^"]*)"|'([^']*)')/);
    const tags = attributes.match(/\btags=\{\s*\[([^\]]*)\]\s*\}/)?.[1];
    return {
        title: title?.[1] ?? title?.[2],
        of: of ? namespaces[of] : undefined,
        namespaces,
        tags: tags ? [...tags.matchAll(/['"]([^'"]+)['"]/g)].map((item) => item[1] as string) : [],
    };
}

const EXTENSIONS = ['', '.tsx', '.ts', '.jsx', '.js'];

/** The file of a relative import of a page, if it is a script. */
function resolveModule(from: string, specifier: string): string | undefined {
    if (!specifier.startsWith('.')) {
        return undefined;
    }
    const base = resolve(dirname(from), specifier);
    return EXTENSIONS.map((extension) => `${base}${extension}`).find(
        (file) => existsSync(file) && /\.[jt]sx?$/.test(file)
    );
}

/**
 * The entries of the MDX pages found by the globs, in the order of their paths. The title of a page is the one of its
 * `<Meta>`, or the one of the stories module of `<Meta of={...} />`; its tags are the ones of the meta of that module and
 * the ones of its `<Meta>`; the modules it imports as namespaces are its `related` stories
 * (`<Canvas of={Stories.Primary} />`). A page without a title is left out, with a warning.
 */
export function buildDocsIndex(root: string, docs: string[]): DocsEntry[] {
    const entries: DocsEntry[] = [];
    for (const file of globSync(docs, { cwd: root, absolute: true }).sort()) {
        const importPath = toImportPath(root, file);
        const parsed = parseMdx(readFileSync(file, 'utf8'));
        const related = Object.values(parsed.namespaces)
            .map((specifier) => resolveModule(file, specifier))
            .filter((resolved): resolved is string => !!resolved)
            .map((resolved) => toImportPath(root, resolved));
        let title = parsed.title;
        let tags = parsed.tags;
        if (parsed.of) {
            const target = resolveModule(file, parsed.of);
            let meta: ReturnType<typeof parseCsf>;
            try {
                meta = target ? parseCsf(target, readFileSync(target, 'utf8')) : undefined;
            } catch (error) {
                // A stories module with a syntax error (while it is edited): the page comes back once it is fixed.
                console.warn(`[workbench] ${importPath}: ${(error as Error).message}, skipped.`);
                continue;
            }
            title ||= meta?.title;
            // As in Storybook, the page of the stories has the tags of their meta too (`deprecated`, `stable`…).
            tags = [...new Set([...(meta?.tags ?? []), ...parsed.tags])];
        }
        if (!title) {
            console.warn(`[workbench] ${importPath}: the page has no title (\`<Meta title="…" />\`), skipped.`);
            continue;
        }
        entries.push({
            id: toId(title, 'Docs'),
            type: 'docs',
            title,
            name: 'Docs',
            importPath,
            tags,
            related,
        });
    }
    return entries;
}

export const INDEXER_PLUGIN = 'workbench-indexer';

/** The api of the indexer, for the plugins that build on the docs pages (found by `INDEXER_PLUGIN`). */
export interface IndexerApi {
    /** The entries of the MDX pages, as `virtual:workbench/index` has them. */
    docsIndex(): DocsEntry[];
}

const INDEX_ID = 'virtual:workbench/index';

/**
 * The index of the workbench, `virtual:workbench/index`: the stories of `virtual:csf/index` and, after them, the MDX
 * pages found by the globs of `docs`, with a lazy `import()` of every page.
 */
export default function indexerPlugin(docs: string[]): Plugin<IndexerApi> {
    let root = process.cwd();
    /** The entries the module was made with, to know whether a change of a file changes them. */
    let loaded: string | undefined;
    /** The entries of the MDX pages, until a page or a stories module changes. */
    let entries: DocsEntry[] | undefined;
    const docsIndex = () => {
        entries ??= buildDocsIndex(root, docs);
        return entries;
    };

    return {
        name: INDEXER_PLUGIN,

        api: { docsIndex },

        configResolved(config) {
            root = config.root;
        },

        buildStart() {
            // A new build of the watch mode: the pages may have changed.
            if (this.meta.watchMode) {
                entries = undefined;
            }
        },

        resolveId: {
            filter: { id: new RegExp(`^${INDEX_ID}$`) },
            handler: () => `\0${INDEX_ID}`,
        },

        load: {
            filter: { id: new RegExp(`^\0${INDEX_ID}$`) },
            handler() {
                const pages = docsIndex();
                loaded = JSON.stringify(pages);
                const importers = pages.map(
                    ({ importPath }) =>
                        `    ${literal(importPath)}: () => import(${literal(resolve(root, importPath.slice(1)))}),`
                );
                return `import { entries as stories, importers as storiesImporters, sources } from 'virtual:csf/index';

export { sources };
export const entries = [...stories, ...${literal(pages)}];
export const importers = {
    ...storiesImporters,
${importers.join('\n')}
};
`;
            },
        },

        configureServer(server) {
            // A new or removed page changes the index; a changed one (or the stories module its title comes from) only
            // when its entry changes.
            const invalidate = (file: string) => {
                if (!/\.(mdx|stories\.[cm]?[jt]sx?)$/.test(file)) {
                    return;
                }
                entries = undefined;
                if (loaded === undefined || JSON.stringify(docsIndex()) === loaded) {
                    return;
                }
                loaded = undefined;
                for (const environment of Object.values(server.environments)) {
                    const module = environment.moduleGraph.getModuleById(`\0${INDEX_ID}`);
                    if (module) {
                        environment.moduleGraph.invalidateModule(module);
                    }
                }
                server.ws.send({ type: 'full-reload' });
            };
            server.watcher.on('add', invalidate);
            server.watcher.on('change', invalidate);
            server.watcher.on('unlink', invalidate);
        },
    };
}
