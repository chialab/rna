import { entryLinks, paths, storyFiles } from './index.js';
import { absoluteGlob, csfPlugins, renderOptions, resolveOptions } from './options.js';
import sitePlugin from './plugin.js';
import { searchRender } from './search.js';
import { writeMarkdown } from './write.js';

/**
 * @import { PluginOptions as VisualRegressionOptions } from '@chialab/vitest-csf-visual-regression'
 * @import { RenderPagesOptions } from '@chialab/vite-plugin-csf/markdown'
 * @import { Plugin, PluginOption } from 'vite'
 * @import { PreviewOptions, ResolvedOptions } from './options.js'
 * @import { WriteMarkdownOptions } from './write.js'
 */

/**
 * The options of the visual regression tests of the stories: the ones of `@chialab/vitest-csf-visual-regression`,
 * whose `project` is the preview of the stories and whose `include` are their globs, and the name of the project of
 * Vitest.
 * @typedef {Omit<VisualRegressionOptions, 'project' | 'include' | 'framework'> & { name?: string }} VisualTestsOptions
 */

/**
 * A project of Vitest for the visual regression tests of the stories (an item of `test.projects`), which extends the
 * config of the root (the browser, the screenshots options). Vitest concatenates the lists of the config of the root
 * with the ones of the project: the `include` of the other tests goes in their own project, not in the root.
 * @typedef {Object} VisualTestsProject
 * @property {true} extends
 * @property {PluginOption[]} plugins
 * @property {{ name: string; dir: string; include: string[] }} test
 */

/**
 * The stories of a project, configured once: the site, its dynamic route, the markdown of other pages (the READMEs)
 * and the visual regression tests take their configuration from it.
 * @typedef {Object} Stories
 * @property {ResolvedOptions} options The options, with their defaults.
 * @property {() => Plugin[]} plugins The plugins of the site, for `vite.plugins` of the config of VitePress.
 * @property {() => ReturnType<typeof paths>} paths The dynamic route of the pages: the default export of
 * `<route>[id].paths.ts`.
 * @property {() => Map<string, string>} links The links of the pages of the entries, by the id of the entry.
 * @property {() => string[]} storyFiles The files of the pages of the stories (for `ignoreFiles` of
 * `vitepress-plugin-llms`).
 * @property {(render?: Parameters<typeof searchRender>[1]) => ReturnType<typeof searchRender>} searchRender The
 * render of the pages of the local search of VitePress (`themeConfig.search.options._render`).
 * @property {(input: Record<string, string>) => RenderPagesOptions} markdown The options of
 * `@chialab/vite-plugin-csf/markdown` to render other MDX pages with the configuration of the site.
 * @property {(options: WriteMarkdownOptions) => Promise<void>} writeMarkdown Write the markdown of other MDX pages with
 * the configuration of the site (the READMEs of the packages).
 * @property {(options?: VisualTestsOptions) => VisualTestsProject} visualTests A project of Vitest that renders the
 * stories with their preview and matches their screenshots (`@chialab/vitest-csf-visual-regression`, which the project
 * installs).
 */

/**
 * The plugins of the visual regression tests: the stories and the preview (`previewId`), the analysis of the elements
 * (the controls, and the manifest that the preview reads), and `@chialab/vitest-csf-visual-regression`.
 * @param {ResolvedOptions} options
 * @param {Omit<VisualTestsOptions, 'name'>} visual
 * @returns {PluginOption[]}
 */
function visualPlugins(options, visual) {
    const preview = options.preview ?? options.project;
    if (!preview) {
        throw new Error('The visual tests of the stories need their preview: set the `preview` option.');
    }
    return [
        ...csfPlugins(options),
        import('@chialab/vitest-csf-visual-regression').then(({ default: csfVisualRegressionPlugin }) =>
            csfVisualRegressionPlugin({
                ...visual,
                project: absoluteGlob(options.root, preview),
                include: options.stories.map((glob) => absoluteGlob(options.root, glob)),
            })
        ),
    ];
}

/**
 * Configure the stories of a project once, in a module of their own that the config of the site, its dynamic route,
 * the scripts and the config of Vitest import:
 *
 * ```ts
 * // docs/.vitepress/stories.ts
 * export default defineStories({ root, stories: ['src/*.stories.ts'], preview: 'src/preview.ts', cem: { sources } });
 *
 * // docs/.vitepress/config.ts
 * export default defineConfig({ vite: { plugins: [stories.plugins()] } });
 *
 * // docs/components/[id].paths.ts
 * export default stories.paths();
 *
 * // scripts/readme.ts
 * await stories.writeMarkdown({ input: { README: 'src/button.mdx' } });
 *
 * // vitest.config.ts
 * export default defineConfig({ test: { projects: [stories.visualTests()] } });
 * ```
 * @param {PreviewOptions} input
 * @returns {Stories}
 */
export function defineStories(input) {
    const options = resolveOptions(input);
    return {
        options,
        plugins: () => sitePlugin(options),
        paths: () => paths(options),
        links: () => entryLinks(options),
        storyFiles: () => storyFiles(options),
        searchRender: (render) => searchRender(options, render),
        markdown: (pages) => renderOptions(options, pages),
        writeMarkdown: (write) => writeMarkdown(options, write),
        visualTests: ({ name = 'visual', ...visual } = {}) => ({
            extends: true,
            plugins: visualPlugins(options, visual),
            test: {
                name,
                dir: options.root,
                include: options.stories,
            },
        }),
    };
}
