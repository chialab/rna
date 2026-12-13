import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PREVIEW_DEFAULTS } from '@chialab/vite-plugin-csf/config';
import { buildIndex, csfApiOf } from '@chialab/vite-plugin-csf/vite';
import { normalizePath } from 'vite';

/**
 * @import { CemPluginApi } from '@chialab/vite-plugin-cem'
 * @import { IndexEntry } from '@chialab/vite-plugin-csf'
 * @import { MarkdownOptions, RenderPagesOptions } from '@chialab/vite-plugin-csf/markdown'
 * @import { PreviewConfig, TagOptions } from '@chialab/vite-plugin-csf/config'
 * @import { Plugin, PluginOption } from 'vite'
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
 * What only the VitePress site needs of the stories, the options of its plugin: the stories, their index (with `order`,
 * `tags` and the globals) and the preview are the ones of the plugin of `@chialab/vite-plugin-csf` of the Vite config
 * that the config of VitePress extends.
 * @typedef {Object} SiteOptions
 * @property {string} [route] The path of the pages of the stories and of the docs. Default: `/components/`.
 * @property {string} [theme] Stylesheet of the stories (the design tokens of the project), relative to the root of the
 * stories: the frame of the stories and the pages of the docs load it.
 * @property {Tools} [tools] The tools of the preview of a story.
 * @property {PreviewConfig['viewports']} [viewports] Preset viewports of the stories, for the viewport tool.
 * @property {PreviewConfig['visions']} [visions] Preset color vision simulations of the stories, for the vision tool.
 * @property {string[]} [blocks] Modules the MDX pages import their blocks from. Default:
 * `@chialab/vitepress-plugin-csf/blocks`.
 * @property {Pick<MarkdownOptions, 'noExternal' | 'plugins'>} [markdown] How the MDX pages are rendered to markdown, in
 * Node, besides the Vite config of the root of the stories: more plugins, and the packages bundled with the pages in dev
 * because they need the plugins of the project.
 */

/**
 * The options of the site with their defaults, and the ones of the stories, from the plugin of
 * `@chialab/vite-plugin-csf`.
 * @typedef {Object} ResolvedOptions
 * @property {string} root The folder of the globs and of the modules of the stories.
 * @property {string[]} stories Globs of the stories modules, relative to `root`.
 * @property {string[]} docs Globs of the MDX pages, relative to `root`.
 * @property {string} [project] The module of the project annotations.
 * @property {string} [theme]
 * @property {string[]} blocks
 * @property {string} route
 * @property {SiteOptions['markdown']} [markdown]
 * @property {CemPluginApi} [cem] The analysis of the elements of the config (`@chialab/vite-plugin-cem`), if it has one.
 * @property {string[]} order
 * @property {Record<string, Tag>} tags
 * @property {NonNullable<PreviewConfig['viewports']>} viewports
 * @property {NonNullable<PreviewConfig['visions']>} visions
 * @property {NonNullable<PreviewConfig['globalTypes']>} globalTypes
 * @property {Record<string, string>} globalParams
 * @property {Tools} tools
 */

/** The page of every entry of the site: `<route>[id].md`, with the content of `paths`. */
export const ROUTE = '/components/';

/** The name of the plugin of the site that has its options (`api.site`): the dynamic route reads them there. */
export const SITE_PLUGIN = 'vitepress-plugin-csf:options';

/** The name of the plugin of the analysis of the elements (`@chialab/vite-plugin-cem`). */
const CEM_PLUGIN = 'vite-plugin-cem';

/**
 * The plugin with a name of a list of plugins, also in nested lists.
 * @template {Plugin} P
 * @param {PluginOption[] | undefined} plugins
 * @param {string} name
 * @returns {P | undefined}
 */
const pluginOf = (plugins, name) => {
    for (const plugin of plugins ?? []) {
        const found = Array.isArray(plugin)
            ? pluginOf(plugin, name)
            : plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === name
              ? plugin
              : undefined;
        if (found) {
            return /** @type {P} */ (found);
        }
    }
};

/**
 * The options of the plugin of the site of a list of plugins, also in nested lists: `undefined` without the plugin.
 * @param {PluginOption[] | undefined} plugins
 * @returns {SiteOptions | undefined}
 */
export const siteOptionsOf = (plugins) =>
    /** @type {Plugin<{ site: SiteOptions }> | undefined} */ (pluginOf(plugins, SITE_PLUGIN))?.api?.site;

/**
 * The options of the site, with the ones of the stories of the plugin of `@chialab/vite-plugin-csf` of a Vite config:
 * the one that the config of VitePress extends.
 * @param {{ plugins?: PluginOption[] }} config
 * @param {SiteOptions} [site]
 * @returns {ResolvedOptions}
 */
export function resolveOptions(config, site = {}) {
    const csf = csfApiOf(config.plugins);
    if (!csf) {
        throw new Error('The Vite config has no plugin of @chialab/vite-plugin-csf.');
    }
    const { options } = csf;
    const defaults = PREVIEW_DEFAULTS;
    return {
        root: csf.root(),
        stories: options.stories ?? [],
        docs: options.docs ?? [],
        project: csf.project,
        theme: site.theme,
        blocks: site.blocks ?? ['@chialab/vitepress-plugin-csf/blocks'],
        route: site.route ?? ROUTE,
        markdown: site.markdown,
        cem: pluginOf(config.plugins, CEM_PLUGIN)?.api,
        order: options.order ?? defaults.order,
        tags: /** @type {Record<string, Tag>} */ (options.tags ?? defaults.tags),
        viewports: site.viewports ?? defaults.viewports,
        visions: site.visions ?? defaults.visions,
        globalTypes: options.globalTypes ?? defaults.globalTypes,
        globalParams: options.globalParams ?? defaults.globalParams,
        tools: site.tools ?? {},
    };
}

/**
 * A glob relative to `root` as an absolute one, also when it is a negation (`!` and the glob).
 * @param {string} root
 * @param {string} glob
 * @returns {string}
 */
export const absoluteGlob = (root, glob) =>
    glob.startsWith('!') ? `!${normalizePath(resolve(root, glob.slice(1)))}` : normalizePath(resolve(root, glob));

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
 * of the site), so the markdown environment has the plugins and the options that the modules of the
 * pages need (aliases, sub-imports, JSX…) and the plugins of the stories and of the analysis of the elements.
 * @param {string} root
 * @returns {string | undefined}
 */
export const configFileOf = (root) => CONFIG_FILES.map((file) => resolve(root, file)).find((file) => existsSync(file));

/**
 * The build of the markdown of the pages has the Vite config of their root, with its own instance of the plugin of the
 * analysis of the elements: it uses the analysis of the site, which extends that config, instead of analyzing the same
 * sources again. Not in dev, where each server discards its analysis when a source changes.
 * @param {CemPluginApi} cem The api of the plugin of the site.
 * @returns {Plugin}
 */
export const sharedAnalysis = (cem) => ({
    name: 'vitepress-plugin-csf:cem',
    configResolved(config) {
        const own = /** @type {Plugin<CemPluginApi> | undefined} */ (
            config.plugins.find((plugin) => plugin.name === CEM_PLUGIN)
        )?.api;
        if (own && own !== cem) {
            own.use(cem);
        }
    },
});

/**
 * The options of `renderPages` for the given MDX pages: the Vite config of the root, with its plugins of the stories and
 * of the elements, the blocks of the site, and the plugins and the packages of the `markdown` option.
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
    plugins: options.markdown?.plugins,
});

/**
 * The entries of the site: the MDX pages and the stories, in the order of their files.
 * @param {ResolvedOptions} options
 * @returns {{ entries: IndexEntry[]; importPaths: string[] }}
 */
export const indexOf = (options) => buildIndex(options.root, [...options.docs, ...options.stories]);
