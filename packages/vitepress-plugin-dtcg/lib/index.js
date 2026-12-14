import { loadTokens } from './tokens.js';

/**
 * @import { Plugin } from 'vite'
 */

export { loadTokens };

const PACKAGE = '@chialab/vitepress-plugin-dtcg';
const TOKENS_ID = 'virtual:dtcg/tokens';

/**
 * @typedef {Object} DtcgOptions
 * @property {string | string[]} [tokens] DTCG files: a resolver (`*.resolver.json`), or token files
 * (`*.tokens.json`), merged in their order. Relative paths start from the working directory, not from the Vite root,
 * which is not the same for the site and for the markdown of its pages. Without them, the components show only CSS
 * custom properties.
 */

/**
 * The Vite plugin of a VitePress site that documents design tokens. With the MDX pages of
 * `@chialab/vitepress-plugin-csf`, it goes in the Vite config file of the stories, which renders their markdown too.
 * @param {DtcgOptions} [options]
 * @returns {Plugin}
 */
export default function vitepressDtcg(options = {}) {
    const paths = [options.tokens ?? []].flat();
    /** @type {Set<string>} */
    let watched = new Set();

    return {
        name: 'vitepress-plugin-dtcg',

        // The theme and the blocks import a virtual module: they are never left to Node.
        config: () => ({
            ssr: { noExternal: [PACKAGE] },
            optimizeDeps: { exclude: [PACKAGE] },
        }),

        configEnvironment(name) {
            return name === 'client' ? undefined : { resolve: { noExternal: [PACKAGE] } };
        },

        resolveId: {
            filter: { id: /^virtual:dtcg\/tokens$/ },
            handler: () => `\0${TOKENS_ID}`,
        },

        load: {
            filter: { id: /^\0virtual:dtcg\/tokens$/ },
            async handler() {
                const { tokens, files } = await loadTokens(paths, process.cwd());
                watched = new Set(files);
                for (const file of files) {
                    this.addWatchFile(file);
                }
                return `export const tokens = ${JSON.stringify(tokens)};`;
            },
        },

        hotUpdate({ file }) {
            if (!watched.has(file)) {
                return;
            }
            const module = this.environment.moduleGraph.getModuleById(`\0${TOKENS_ID}`);
            return module ? [module] : undefined;
        },
    };
}
