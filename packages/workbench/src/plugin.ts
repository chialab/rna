import { existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cemPlugin, { type CemPluginOptions } from '@chialab/vite-plugin-cem';
import markdownPlugin, {
    MARKDOWN_ENVIRONMENT,
    type MarkdownOptions,
    remarkDocs,
} from '@chialab/vite-plugin-csf/markdown';
import testsPlugin, { type TestsOptions } from '@chialab/vite-plugin-csf/tests';
import csfPlugin, { type CsfOptions } from '@chialab/vite-plugin-csf/vite';
import llmsPlugin, { type LlmsOptions } from '@chialab/vite-plugin-csf-llms';
import { createProcessor, type ProcessorOptions } from '@mdx-js/mdx';
import { normalizePath, type Plugin } from 'vite';
import configPlugin, { type ConfigPluginOptions } from './config-plugin.ts';
import indexerPlugin, { INDEXER_PLUGIN, type IndexerApi } from './indexer.ts';
import type { MdxOptions } from './options.ts';
import pagesPlugin, { APP_DIR } from './pages.ts';
import prerenderPlugin from './prerender.ts';

/** The publication of the docs for the machines (`@chialab/vite-plugin-csf-llms`). */
export type ExportOptions = Omit<LlmsOptions, 'docs' | 'title'>;
export type { TestsOptions } from '@chialab/vite-plugin-csf/tests';
export type {
    BrandLink,
    GlobalType,
    MdxOptions,
    MdxRenderer,
    TagColor,
    TagOptions,
    ViewportPreset,
    WorkbenchConfig,
} from './options.ts';
export { defineConfig } from './options.ts';
export { APP_DIR, WORKBENCH_PATH } from './pages.ts';
export { MARKDOWN_ENVIRONMENT };

const DNA = '@chialab/dna';
/** The renderer of the MDX pages. */
const MDX_RENDER_ID = 'virtual:workbench/mdx-render';
/** The element of the docs pages. */
const DOCS_PAGE_ID = 'virtual:workbench/docs-page';
/** A module of the workbench, which its dependencies are resolved from. */
const WORKBENCH_MODULE = fileURLToPath(import.meta.url);

export interface WorkbenchOptions extends ConfigPluginOptions, Omit<CsfOptions, 'route'> {
    /** Globs of the stories modules, relative to the Vite root. */
    stories: string[];
    /**
     * The analysis of the custom elements (`@chialab/vite-plugin-cem`, with `sources`): the controls of the stories
     * and the API of the elements in the docs come from it. By default no element is analyzed and no manifest is
     * emitted.
     */
    cem?: CemPluginOptions;
    /** Globs of the MDX pages, relative to the Vite root. */
    docs?: string[];
    /**
     * Module whose default export is the element of the docs pages: a subclass of `DocsPage` of
     * `@chialab/workbench/blocks` that adds the parts of the project around the page (a footer…), like the
     * `DocsContainer` of Storybook.
     */
    docsPage?: string;
    /** The JSX runtime of the MDX pages and their renderer (default: DNA). */
    mdx?: MdxOptions;
    /**
     * The markdown of the MDX pages (`@chialab/vite-plugin-csf/markdown`), for the export of the docs: the pages are the
     * ones of `docs`, and they import their blocks from `@chialab/workbench/blocks`.
     */
    markdown?: Omit<MarkdownOptions, 'input' | 'blocks'>;
    /**
     * The export of the docs: `llms.txt`, `llms-full.txt` and the markdown of the pages (`@chialab/vite-plugin-csf-llms`),
     * and the prerendered pages.
     */
    export?: ExportOptions;
    /**
     * The tests panel, in dev: the shell lists the Vitest tests of the story, the ones of its `vitest` field and of the
     * one of its meta (types in `@chialab/workbench/csf`), and runs them on the dev server. `true`, or the options of
     * the runs. It needs `vitest` (an optional peer dependency).
     */
    tests?: boolean | TestsOptions;
}

/** Plugins of the pages in the browser, not of the markdown environment, which renders the MDX pages in Node. */
export function browserOnly(plugins: Plugin | Plugin[]): Plugin[] {
    return [plugins].flat().map((plugin) => ({
        ...plugin,
        applyToEnvironment: (environment) => environment.name !== MARKDOWN_ENVIRONMENT,
    }));
}

/** A virtual module that is a module of the project, or one of the workbench. */
function modulePlugin(name: string, id: string, file: string | undefined, fallback: string): Plugin {
    return {
        name,
        resolveId: {
            filter: { id: new RegExp(`^${id}$`) },
            async handler() {
                const resolved = await this.resolve(file ?? fallback);
                if (!resolved) {
                    throw new Error(`Cannot resolve ${file}.`);
                }
                return resolved;
            },
        },
    };
}

/**
 * Compile the MDX pages (`.mdx`) to JavaScript modules, with the compiler of MDX: development builds use the
 * development JSX runtime.
 */
function mdxCompilePlugin(options: ProcessorOptions): Plugin {
    let processor: ReturnType<typeof createProcessor> | undefined;
    return {
        name: 'workbench-mdx',
        enforce: 'pre',
        config(_config, env) {
            processor = createProcessor({ ...options, development: env.mode === 'development' });
        },
        transform: {
            filter: { id: /\.mdx$/ },
            async handler(value, path) {
                processor ??= createProcessor(options);
                return { code: String(await processor.process({ path, value })), map: null };
            },
        },
    };
}

/**
 * The MDX pages in the browser: compiled with their JSX runtime and the syntax of the docs (`remark-docs`: code groups,
 * alerts), and rendered by their renderer in the page of the docs (`docsPage`).
 */
function mdxPlugins(options: WorkbenchOptions): Plugin[] {
    const jsxImportSource = options.mdx?.jsxImportSource ?? DNA;
    const dna = jsxImportSource === DNA;
    if (!dna && !options.mdx?.render) {
        throw new Error(`The MDX pages use ${jsxImportSource}: \`mdx.render\` is required to render them.`);
    }
    return browserOnly([
        {
            name: 'workbench-mdx-dna',
            enforce: 'pre',
            // The JSX runtime of DNA, resolved from the workbench: the one of the project when it has it (`dedupe`).
            resolveId: {
                filter: { id: new RegExp(`^${DNA}/jsx-(dev-)?runtime$`) },
                handler(id, importer) {
                    return dna && importer?.endsWith('.mdx') ? this.resolve(id, WORKBENCH_MODULE) : null;
                },
            },
        },
        mdxCompilePlugin({
            jsxImportSource,
            ...(dna ? { elementAttributeNameCase: 'html' } : {}),
            remarkPlugins: [remarkDocs],
        }),
        modulePlugin('workbench-mdx-render', MDX_RENDER_ID, options.mdx?.render, `${APP_DIR}/docs/render`),
        modulePlugin('workbench-docs-page', DOCS_PAGE_ID, options.docsPage, `${APP_DIR}/docs/page`),
    ]);
}

/** The major version of a package.json. */
const majorOf = (file: string): string | undefined =>
    (JSON.parse(readFileSync(file, 'utf8')) as { version?: string }).version?.split('.')[0];

/** The package.json of DNA in the `node_modules` of a directory or of its parents, if any. */
function findDna(dir: string): string | undefined {
    for (let current = dir; ; current = dirname(current)) {
        const file = join(current, 'node_modules', DNA, 'package.json');
        if (existsSync(file)) {
            return file;
        }
        if (dirname(current) === current) {
            return undefined;
        }
    }
}

/** The package.json of the DNA of the workbench. */
const WORKBENCH_DNA = join(dirname(fileURLToPath(import.meta.resolve(DNA))), '..', 'package.json');

/**
 * Whether the project has its own DNA, of the same major version as the one of the workbench: the pages then use it,
 * so that the shell, the preview and the stories share one DNA (one registry of the elements, one render).
 */
export function hasProjectDna(root: string): boolean {
    const file = findDna(root);
    return !!file && majorOf(file) === majorOf(WORKBENCH_DNA);
}

/**
 * The workbench: the shell and the preview of the stories, and the pages of the MDX docs, with their index, the controls
 * and the API of the elements from their analysis, the static routes of the shell and the export of the docs.
 * `vite build` builds a static site (and the markdown of the docs, in parallel).
 */
export default function workbench(options: WorkbenchOptions): Plugin[] {
    const title = options.config?.title ?? 'Workbench';
    const docs = options.docs ?? [];
    // The markdown environment renders the MDX pages, for their export: only for a project that has them.
    const markdown = docs.length
        ? markdownPlugin({ ...options.markdown, input: docs, blocks: ['@chialab/workbench/blocks'] })
        : undefined;
    return [
        configPlugin(options),
        csfPlugin({ project: options.project }),
        indexerPlugin(options.stories, docs),
        ...pagesPlugin({ title }),
        cemPlugin({ fileName: false, ...options.cem, sources: options.cem?.sources ?? [] }),
        ...mdxPlugins(options),
        ...(markdown
            ? [
                  ...markdown.plugins,
                  llmsPlugin({ ...options.export, docs, title }),
                  prerenderPlugin({ order: options.config?.order, tags: options.config?.tags }),
              ]
            : []),
        ...(options.tests
            ? [
                  testsPlugin(
                      options.tests === true ? {} : options.tests,
                      (config) =>
                          (
                              config.plugins.find((plugin) => plugin.name === INDEXER_PLUGIN)?.api as
                                  | IndexerApi
                                  | undefined
                          )?.storiesIndex().importPaths ?? []
                  ),
              ]
            : []),
        {
            name: 'workbench-deps',
            config(config) {
                // One DNA in the pages: the one of the project, when it has it; otherwise the one of the workbench.
                const root = resolve(config.root ?? process.cwd());
                const shared = hasProjectDna(root);
                const dna = [DNA, `${DNA}/jsx-runtime`];
                // The modules of the project that the pages import through virtual modules, which the dev server does
                // not scan: their dependencies (the decorators of the annotations, the blocks of the docs page) would
                // be found late, and the page reloaded. Packages are left out: they are not files to scan.
                const entries = [options.project, options.docsPage, options.mdx?.render]
                    .filter((file): file is string => !!file && (isAbsolute(file) || file.startsWith('.')))
                    .map((file) => normalizePath(resolve(root, file)));
                return {
                    resolve: shared ? { dedupe: [DNA] } : {},
                    optimizeDeps: {
                        entries,
                        // The pages of the workbench load its modules from the package: optimized, the blocks that the
                        // project imports would be a second copy of them, which defines the elements again.
                        exclude: ['@chialab/workbench'],
                        // Dependencies of the pages of the workbench, not of the project (`>`: resolved from the
                        // workbench): the dev server does not find them when it scans the pages of the project.
                        include: [
                            ...(shared ? dna : []),
                            ...[
                                ...(shared ? [] : dna),
                                '@chialab/loock',
                                '@chialab/synapse',
                                '@chialab/vite-plugin-csf',
                                '@chialab/vite-plugin-csf/cem',
                                '@chialab/vite-plugin-csf/reference',
                                // Loaded with dynamic imports, which the dev server would find late and reload
                                // the page for.
                                'axe-core',
                                'prismjs',
                                ...['bash', 'css', 'json', 'typescript', 'jsx', 'tsx'].map(
                                    (name) => `prismjs/components/prism-${name}.js`
                                ),
                            ].map((id) => `@chialab/workbench > ${id}`),
                        ],
                    },
                };
            },
        },
    ];
}
