/**
 * @import { FilterPattern, Plugin } from 'vite'
 */
import { fileURLToPath } from 'node:url';
import MagicString from 'magic-string';
import { createFilter } from 'vite';

/**
 * The module id of the hot module replacement runtime.
 */
const RUNTIME_ID = '@chialab/hmr-dna';

/**
 * @typedef {Object} HmrPluginOptions
 * @property {FilterPattern} [include] Files to inject the hot module replacement in. Defaults to JavaScript and TypeScript files.
 * @property {FilterPattern} [exclude] Files to exclude. Defaults to dependencies in `node_modules`.
 */

/**
 * Check if the module body contains DNA component definitions.
 * @param {string} code The module code.
 * @returns {boolean}
 */
export function containsComponent(code) {
    if (code.includes('customElements.define(')) {
        return true;
    }
    if (!code.includes('@chialab/dna')) {
        return false;
    }
    return /\b(customElement|define)\s*\(/.test(code);
}

/**
 * Inject the hot module replacement runtime in a module which defines DNA components,
 * and make the module accept its own updates.
 * @param {string} code The module code.
 * @param {string} [runtimeId] The id of the runtime module.
 * @returns {{ code: string; map: import('magic-string').SourceMap } | null}
 */
export function injectHmr(code, runtimeId = RUNTIME_ID) {
    if (!containsComponent(code)) {
        return null;
    }

    const output = new MagicString(code);
    output.prepend(`import ${JSON.stringify(runtimeId)};\n`);
    if (!/import\.meta\.hot\.accept\(/.test(code)) {
        output.append('\nif (import.meta.hot) {\n    import.meta.hot.accept();\n}\n');
    }

    return {
        code: output.toString(),
        map: output.generateMap({ hires: true }),
    };
}

/**
 * Hot module replacement for DNA components.
 * @param {HmrPluginOptions} [options]
 * @returns {Plugin}
 */
export function hmrPlugin({ include = /\.[cm]?[jt]sx?$/, exclude = /[\\/]node_modules[\\/]/ } = {}) {
    const filter = createFilter(include, exclude);
    /** @type {string | undefined} */
    let runtimePath;

    return {
        name: 'hmr-dna',

        apply(_config, { command, isPreview, mode }) {
            // Vitest runs a dev server in `test` mode, but it re-runs tests instead of hot replacing modules.
            return command === 'serve' && !isPreview && mode !== 'test';
        },

        config() {
            return {
                resolve: {
                    // the runtime must share the DNA registries with the application
                    dedupe: ['@chialab/dna'],
                },
            };
        },

        resolveId(id) {
            if (id !== RUNTIME_ID) {
                return null;
            }
            // resolve the runtime from the plugin, since the project may not depend on it directly
            runtimePath ??= fileURLToPath(import.meta.resolve(RUNTIME_ID));
            return runtimePath;
        },

        transform(code, id) {
            if (id.startsWith('\0')) {
                return null;
            }
            const [path] = id.split('?');
            if (!filter(path)) {
                return null;
            }

            return injectHmr(code);
        },
    };
}

export default hmrPlugin;
