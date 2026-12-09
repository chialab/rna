import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cemPlugin, { type CemPluginOptions } from '@chialab/vite-plugin-cem';
import csfPlugin, { type CsfOptions } from '@chialab/vite-plugin-csf/vite';
import type { Plugin } from 'vite';
import configPlugin, { type ConfigPluginOptions } from './config-plugin.ts';
import staticPlugin from './static.ts';

export type { BrandLink, GlobalType, TagColor, TagOptions, ViewportPreset, WorkbenchConfig } from './options.ts';
export { defineConfig } from './options.ts';
export { APP_DIR, WORKBENCH_PATH } from './static.ts';

const DNA = '@chialab/dna';

export interface WorkbenchOptions extends ConfigPluginOptions, CsfOptions {
    /**
     * The analysis of the custom elements (`@chialab/vite-plugin-cem`, with `sources`): the controls of the stories
     * come from it. By default no element is analyzed and no manifest is emitted.
     */
    cem?: CemPluginOptions;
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
 * The workbench: the shell and the preview of the stories, with their index, their controls from the analysis of the
 * custom elements, and the static routes of the shell. `vite build` builds a static site.
 */
export default function workbench(options: WorkbenchOptions): Plugin[] {
    return [
        configPlugin(options),
        csfPlugin({ stories: options.stories, project: options.project }),
        ...staticPlugin({ title: options.config?.title ?? 'Workbench' }),
        cemPlugin({ fileName: false, ...options.cem, sources: options.cem?.sources ?? [] }),
        {
            name: 'workbench-deps',
            config(config) {
                // One DNA in the pages: the one of the project, when it has it; otherwise the one of the workbench.
                const shared = hasProjectDna(resolve(config.root ?? process.cwd()));
                const dna = [DNA, `${DNA}/jsx-runtime`];
                return {
                    resolve: shared ? { dedupe: [DNA] } : {},
                    optimizeDeps: {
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
