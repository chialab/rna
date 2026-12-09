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
            config() {
                return {
                    optimizeDeps: {
                        // Dependencies of the pages of the workbench, not of the project (`>`: resolved from the
                        // workbench): the dev server does not find them when it scans the pages of the project.
                        include: [
                            DNA,
                            `${DNA}/jsx-runtime`,
                            '@chialab/loock',
                            '@chialab/synapse',
                            '@chialab/vite-plugin-csf',
                            '@chialab/vite-plugin-csf/cem',
                            // Loaded with dynamic imports, which the dev server would find late and reload the page for.
                            'axe-core',
                            'prismjs',
                            ...['bash', 'css', 'json', 'typescript', 'jsx', 'tsx'].map(
                                (name) => `prismjs/components/prism-${name}.js`
                            ),
                        ].map((id) => `@chialab/workbench > ${id}`),
                    },
                };
            },
        },
    ];
}
