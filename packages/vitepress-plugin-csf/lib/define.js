import { MARKDOWN_ENVIRONMENT } from '@chialab/vite-plugin-csf/markdown';
import { entryLinks, paths, storyFiles } from './index.js';
import { absoluteGlob, csfPlugins, renderOptions, resolveOptions } from './options.js';
import { sitePlugins } from './plugin.js';
import { searchRender } from './search.js';
import { writeMarkdown } from './write.js';

/**
 * @import { PluginOptions as VisualRegressionOptions } from '@chialab/vitest-csf-visual-regression'
 * @import { RenderPagesOptions } from '@chialab/vite-plugin-csf/markdown'
 * @import { Plugin, PluginOption, UserConfig } from 'vite'
 * @import { PreviewOptions, ResolvedOptions } from './options.js'
 * @import { WriteMarkdownOptions } from './write.js'
 */

/**
 * The options of the visual regression tests of the stories: the ones of `@chialab/vitest-csf-visual-regression`,
 * whose `project` is the preview of the stories and whose `include` are their globs, and the name of the project of
 * Vitest that runs them.
 * @typedef {Omit<VisualRegressionOptions, 'project' | 'include' | 'framework'> & { project?: string }} VisualTestsOptions
 */

/**
 * The stories of a project, configured once: the Vite config of the project has their plugins (`plugins()`), and the
 * site, its dynamic route, the markdown of other pages (the READMEs) and the visual regression tests take their
 * configuration from it.
 * @typedef {Object} Stories
 * @property {ResolvedOptions} options The options, with their defaults.
 * @property {() => Plugin[]} plugins The plugins of the stories, for the Vite config of the project: the stories and
 * their index, the preview (`previewId`), the analysis of the elements and, in the Vitest project of the visual tests,
 * the visual regression tests of the stories. They are left out of the builds of a library (`build.lib`). `storiesOf` finds the stories in a config that has them.
 * @property {() => Plugin[]} site The plugins of the VitePress site only (the frame of the stories, the docs pages of
 * the dynamic route, the theme), for `vite.plugins` of the config of VitePress, which extends the Vite config of the
 * project.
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
 */

/** The name of the plugin that holds the stories, which `storiesOf` looks for. */
const STORIES_PLUGIN = 'vitepress-plugin-csf:stories';

/**
 * A plugin of the stories where the stories are: not in the build of a library (the packages of a project built with
 * its Vite config), nor in the markdown environment, which the renders of the pages, with the Vite config of the
 * project, give plugins of the stories of its own.
 * @param {Plugin} plugin
 * @returns {Plugin}
 */
const withStories = (plugin) => ({
    ...plugin,
    apply: (config) => !config.build?.lib,
    applyToEnvironment: (environment) => environment.name !== MARKDOWN_ENVIRONMENT,
});

/**
 * The name of the Vitest project of a config.
 * @param {UserConfig} config
 * @returns {string | undefined}
 */
function testProjectOf(config) {
    const name = /** @type {{ test?: { name?: string | { label?: string } } }} */ (config).test?.name;
    return typeof name === 'string' ? name : name?.label;
}

/**
 * The visual regression tests of the stories, with `@chialab/vitest-csf-visual-regression` (loaded only there): in the
 * Vitest project of the visual tests, which they add the stories to, and nowhere else.
 * @param {ResolvedOptions} options
 * @param {VisualTestsOptions} [visual]
 * @returns {Plugin}
 */
function visualTestsPlugin(options, { project = 'visual', ...visual } = {}) {
    /** @type {Plugin | undefined} */
    let tests;
    return {
        name: 'vitepress-plugin-csf:visual-tests',
        enforce: 'pre',
        async config(config, { mode }) {
            if (mode !== 'test' || testProjectOf(config) !== project) {
                return;
            }
            const preview = options.preview ?? options.project;
            if (!preview) {
                throw new Error('The visual tests of the stories need their preview: set the `preview` option.');
            }
            const { default: csfVisualRegressionPlugin } = await import('@chialab/vitest-csf-visual-regression');
            tests = csfVisualRegressionPlugin({
                ...visual,
                project: absoluteGlob(options.root, preview),
                include: options.stories.map((glob) => absoluteGlob(options.root, glob)),
            });
            // It changes the config it is given: the commands of the browser, the dependencies to optimize.
            await /** @type {(config: UserConfig) => unknown} */ (tests.config)(config);
            return /** @type {UserConfig} */ ({ test: { dir: options.root, include: options.stories } });
        },
        transform(code, id) {
            // The transform of the plugin of the visual tests is a function: it appends the tests to the stories.
            const transform =
                /** @type {((code: string, id: string) => { code: string; map: any } | null) | undefined} */ (
                    tests?.transform
                );
            return transform?.(code, id) ?? null;
        },
    };
}

/**
 * Configure the stories of a project once. The Vite config of the project has their plugins, the configs of VitePress
 * and of Vitest extend it, and the other modules find the stories in it with `storiesOf`:
 *
 * ```ts
 * // vite.config.ts
 * export default defineConfig({
 *     plugins: [storiesPlugin({ root, configFile: import.meta.filename, stories: ['src/*.stories.ts'], preview: 'src/preview.ts' })],
 * });
 *
 * // docs/.vitepress/config.ts
 * const stories = storiesOf(viteConfig);
 * export default defineConfig({ vite: mergeConfig(viteConfig, { plugins: [stories.site()] }) });
 *
 * // docs/components/[id].paths.ts
 * export default storiesOf(viteConfig).paths();
 *
 * // vitest.config.ts
 * export default mergeConfig(viteConfig, { test: { projects: [{ extends: true, test: { name: 'visual' } }] } });
 * ```
 * @param {PreviewOptions} input
 * @returns {Stories}
 */
export function defineStories(input) {
    const options = resolveOptions(input);
    /** @type {Stories} */
    const stories = {
        options,
        plugins: () => [
            { name: STORIES_PLUGIN, api: { stories } },
            ...csfPlugins(options, true).map(withStories),
            visualTestsPlugin(options, options.visual),
        ],
        site: () => sitePlugins(options),
        paths: () => paths(options),
        links: () => entryLinks(options),
        storyFiles: () => storyFiles(options),
        searchRender: (render) => searchRender(options, render),
        markdown: (pages) => renderOptions(options, pages),
        writeMarkdown: (write) => writeMarkdown(options, write),
    };
    return stories;
}

/**
 * The plugins of the stories of a project, for its Vite config (`defineStories(options).plugins()`).
 * @param {PreviewOptions} options
 * @returns {Plugin[]}
 */
export const storiesPlugin = (options) => defineStories(options).plugins();

/**
 * The plugins of a config, also in nested lists: not the ones that are still promises.
 * @param {PluginOption[] | undefined} plugins
 * @returns {Plugin[]}
 */
const flatPlugins = (plugins = []) =>
    plugins.flatMap((plugin) =>
        Array.isArray(plugin)
            ? flatPlugins(plugin)
            : plugin && typeof plugin === 'object' && 'name' in plugin
              ? [/** @type {Plugin} */ (plugin)]
              : []
    );

/**
 * The stories of a Vite config that has their plugins (`storiesPlugin`): to configure the site, its dynamic route and
 * the scripts from the Vite config of the project.
 * @param {{ plugins?: PluginOption[] }} config
 * @returns {Stories}
 */
export function storiesOf(config) {
    const plugin = flatPlugins(config.plugins).find((plugin) => plugin.name === STORIES_PLUGIN);
    if (!plugin) {
        throw new Error('The config has no stories: add the plugins of `storiesPlugin` to its plugins.');
    }
    return /** @type {{ stories: Stories }} */ (plugin.api).stories;
}
