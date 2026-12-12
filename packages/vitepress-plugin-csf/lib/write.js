import { MARKDOWN_ENVIRONMENT, default as markdownPlugin } from '@chialab/vite-plugin-csf/markdown';
import { createBuilder } from 'vite';
import { renderOptions } from './options.js';

/**
 * @import { MarkdownOptions } from '@chialab/vite-plugin-csf/markdown'
 * @import { BuildEnvironment } from 'vite'
 * @import { ResolvedOptions } from './options.js'
 */

/**
 * @typedef {Object} WriteMarkdownOptions
 * @property {Record<string, string>} input The MDX pages, by the name of their markdown file in `outDir`, without the
 * extension: `{ 'packages/button/README': 'packages/button/src/button.mdx' }`. The paths are relative to `root`.
 * @property {string} [outDir] Where the markdown files are written, relative to `root`. Default: `root`.
 * @property {MarkdownOptions['variants']} [variants] Other sets of blocks, as in `@chialab/vite-plugin-csf/markdown`.
 */

/**
 * Write the markdown of MDX pages with the configuration of the site, outside of it (the READMEs of the packages, for
 * example): one build of the markdown environment, so the modules that the pages share are bundled once. The Vite
 * config (`configFile`), the blocks, the plugins of the stories, of the preview and of the analysis of the elements,
 * and the ones of the `markdown` option, are the ones of the pages of the site.
 * @param {ResolvedOptions} options
 * @param {WriteMarkdownOptions} write
 * @returns {Promise<void>}
 */
export async function writeMarkdown(options, { input, outDir = '.', variants }) {
    const { root, configFile, ...markdown } = renderOptions(options, input);
    const plugin = markdownPlugin({ ...markdown, outDir, variants });
    // A build sets `NODE_ENV` to `production` when it is not set: a dev server of the same process would then run as a
    // production one.
    const nodeEnv = process.env.NODE_ENV;
    try {
        const builder = await createBuilder({
            root,
            configFile,
            publicDir: false,
            logLevel: 'warn',
            plugins: plugin.plugins,
            // The markdown is a by-product: the time spent by the plugins is no news.
            build: { rolldownOptions: { checks: { pluginTimings: false } } },
        });
        const environment = builder.environments[MARKDOWN_ENVIRONMENT];
        if (!environment) {
            throw new Error('No markdown environment.');
        }
        await builder.build(/** @type {BuildEnvironment} */ (environment));
    } finally {
        if (nodeEnv === undefined) {
            delete process.env.NODE_ENV;
        } else {
            process.env.NODE_ENV = nodeEnv;
        }
    }
}
