import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import cemPlugin from '@chialab/vite-plugin-cem';
import { PREVIEW_DEFAULTS, resolveConfig as withDefaults } from '@chialab/vite-plugin-csf/config';
import csfPlugin, { buildIndex } from '@chialab/vite-plugin-csf/vite';
import { normalizePath } from 'vite';

/**
 * @import { CemPluginOptions } from '@chialab/vite-plugin-cem'
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { MarkdownOptions, RenderPagesOptions } from '@chialab/vite-plugin-csf/markdown'
 * @import { PreviewConfig, TagOptions } from '@chialab/vite-plugin-csf/config'
 * @import { Plugin } from 'vite'
 */

/**
 * How the sidebar shows the entries with a tag: the badge has a type of the badges of VitePress.
 * @typedef {TagOptions & { type?: 'info' | 'tip' | 'warning' | 'danger' }} Tag
 */

/**
 * The tools of the preview of a story, by id: `viewport`, `vision` and the ids of the globals (`theme`, `direction`,
 * `motion`…). A tool set to `false` is not shown; a global without its tool has its default value, so the `auto` theme
 * follows the appearance of the site: `{ theme: false }` leaves the theme of the stories to the toggle of VitePress.
 * @typedef {Record<string, boolean>} Tools
 */

/**
 * What the site shows of the stories.
 * @typedef {PreviewConfig<Tag> & { tools?: Tools }} SiteConfig
 */

/**
 * @typedef {Object} PreviewOptions
 * @property {string[]} stories Globs of the stories modules, relative to `root`.
 * @property {string[]} [docs] Globs of the MDX pages, relative to `root`.
 * @property {string} [root] The folder of the globs and of the modules of the options. Default: the working directory.
 * @property {string} [project] Module whose default export are the project annotations of the stories of CSF 3.
 * Default: `preview`.
 * @property {string} [preview] Module whose default export is the preview of the stories (`definePreview`): the stories
 * of CSF 4 create their meta from it, and it is the project annotations when `project` is not set.
 * @property {string} [previewId] The specifier the stories import the preview with (`#stories/preview`), resolved to
 * `preview` by the plugins of the stories: in the site, in the markdown of the pages and in the tests.
 * @property {string} [theme] Stylesheet of the stories (the design tokens of the project): the frame of the stories and
 * the pages of the docs load it.
 * @property {SiteConfig} [config] What the site shows of the stories.
 * @property {CemPluginOptions} [cem] The analysis of the custom elements: the controls of the stories and the API of
 * the elements in the docs come from it.
 * @property {string[]} [blocks] Modules the MDX pages import their blocks from. Default:
 * `@chialab/vitepress-plugin-csf/blocks`.
 * @property {string} [route] The path of the pages of the stories and of the docs. Default: `/components/`.
 * @property {Pick<MarkdownOptions, 'noExternal' | 'plugins'>} [markdown] How the MDX pages are rendered to markdown, in
 * Node: the Vite plugins that their modules need (the ones of the project: JSX, aliases, sub-imports, …) and the
 * packages bundled with them, because they need those plugins.
 */

/**
 * @typedef {Required<Pick<PreviewOptions, 'stories' | 'docs' | 'root' | 'blocks' | 'route'>> & PreviewOptions} ResolvedOptions
 */

/** The page of every entry of the site: `<route>[id].md`, with the content of `paths`. */
export const ROUTE = '/components/';

/**
 * Typed helper for the options of a site.
 * @param {PreviewOptions} options
 * @returns {PreviewOptions}
 */
export const defineConfig = (options) => options;

/**
 * The options with their defaults.
 * @param {PreviewOptions} options
 * @returns {ResolvedOptions}
 */
export function resolveOptions(options) {
    return {
        ...options,
        docs: options.docs ?? [],
        root: resolve(options.root ?? process.cwd()),
        blocks: options.blocks ?? ['@chialab/vitepress-plugin-csf/blocks'],
        route: options.route ?? ROUTE,
    };
}

/**
 * What the site shows of the stories, with the defaults.
 * @param {SiteConfig} [config]
 * @returns {Required<SiteConfig>}
 */
export const resolveConfig = (config = {}) =>
    withDefaults(/** @type {Partial<Required<SiteConfig>>} */ (config), { ...PREVIEW_DEFAULTS, tools: {} });

/**
 * A glob relative to `root` as an absolute one, also when it is a negation (`!` and the glob).
 * @param {string} root
 * @param {string} glob
 * @returns {string}
 */
export const absoluteGlob = (root, glob) =>
    glob.startsWith('!') ? `!${normalizePath(resolve(root, glob.slice(1)))}` : normalizePath(resolve(root, glob));

/** The key of the plugins of the analysis of the elements on `globalThis`. */
const CEM_PLUGINS = Symbol.for('@chialab/vitepress-plugin-csf/cem');

/**
 * The plugin of the analysis of the elements of every site, by its options: one for the markdown of the pages and for
 * the site, which analyze the same sources once. On `globalThis`, for VitePress loads the config and the dynamic route
 * as two modules.
 * @type {Map<string, Plugin>}
 */
const cemPlugins = Reflect.get(globalThis, CEM_PLUGINS) ?? new Map();
Reflect.set(globalThis, CEM_PLUGINS, cemPlugins);

/**
 * The plugin of the analysis of the elements of a site.
 * @param {ResolvedOptions} options
 * @param {string[]} sources The absolute globs of the sources.
 */
function cemPluginOf(options, sources) {
    // The functions of the options (the plugins of the analyzer, the module paths) are part of the key by their code.
    const key = JSON.stringify([options.root, options.cem, sources], (_, value) =>
        typeof value === 'function' ? String(value) : value
    );
    let plugin = cemPlugins.get(key);
    if (!plugin) {
        plugin = cemPlugin({ fileName: false, ...options.cem, sources });
        cemPlugins.set(key, plugin);
    }
    return plugin;
}

/**
 * The plugins of the stories (with the index of the site, with `index`) and of the analysis of the elements: of the
 * site, and of the markdown of the pages (`<Canvas>`, `<ArgTypes>`). The analysis is the same for both.
 * @param {ResolvedOptions} options
 * @param {boolean} [index]
 * @returns {Plugin[]}
 */
export function csfPlugins(options, index = false) {
    // Vite resolves the globs from its root: the source folder of the site.
    const absolute = (/** @type {string[]} */ globs) => globs.map((glob) => absoluteGlob(options.root, glob));
    return [
        csfPlugin({
            project: options.project && resolve(options.root, options.project),
            preview: options.preview && resolve(options.root, options.preview),
            previewId: options.previewId,
            ...(index ? { stories: absolute(options.stories), docs: absolute(options.docs) } : {}),
        }),
        cemPluginOf(options, absolute(options.cem?.sources ?? [])),
    ];
}

/** The names of the config files that Vite looks for in its root, in its order. */
const CONFIG_FILES = [
    'vite.config.js',
    'vite.config.mjs',
    'vite.config.ts',
    'vite.config.cjs',
    'vite.config.mts',
    'vite.config.cts',
];

/**
 * The Vite config of a root, as Vite finds it: the MDX pages are rendered to markdown with it, in Node (the docs pages
 * of the site, `writeMarkdown`), so the markdown environment has the plugins and the options that the modules of the
 * pages need (aliases, sub-imports, JSX…). Its plugins of the stories (`storiesPlugin`) stay out of the markdown
 * environment, which has its own.
 * @param {string} root
 * @returns {string | undefined}
 */
export const configFileOf = (root) => CONFIG_FILES.map((file) => resolve(root, file)).find((file) => existsSync(file));

/**
 * The options of `renderPages` for the given MDX pages: the Vite config of the root, the blocks of the site, the plugins of the
 * stories and of the elements, and the ones of the `markdown` option.
 * @param {ResolvedOptions} options
 * @param {Record<string, string>} input
 * @returns {RenderPagesOptions}
 */
export const renderOptions = (options, input) => ({
    root: options.root,
    configFile: configFileOf(options.root) ?? false,
    input,
    blocks: options.blocks,
    noExternal: options.markdown?.noExternal,
    plugins: [...(options.markdown?.plugins ?? []), ...csfPlugins(options)],
});

/**
 * The entries of the site: the MDX pages and the stories, in the order of their files.
 * @param {ResolvedOptions} options
 * @returns {{ entries: IndexEntry[]; importPaths: string[] }}
 */
export const indexOf = (options) => buildIndex(options.root, [...options.docs, ...options.stories]);

/**
 * The options of the markdown of the pages (`@chialab/vite-plugin-csf/markdown`) for the given options of the site, to
 * render other pages with the configuration of the site, the READMEs of the packages for example: its root, blocks,
 * packages to bundle and plugins, with the ones of the stories and of the analysis of the elements.
 * @param {PreviewOptions} options
 * @param {Record<string, string>} input The pages, by their name in the output.
 * @returns {RenderPagesOptions}
 */
export const markdownOptions = (options, input) => renderOptions(resolveOptions(options), input);
