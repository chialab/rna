import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { type ResolvedConfig, resolveConfig, type WorkbenchConfig } from './options.ts';
import { escapeHtml, literal } from './utils.ts';

export interface ConfigPluginOptions {
    /** The configuration of the shell, of the preview and of the docs. */
    config?: WorkbenchConfig;
    /**
     * Stylesheet of the pages that render the stories (the preview, the docs), relative to the Vite root: the design
     * tokens of the project.
     */
    theme?: string;
    /** Markup added to the `<head>` of the shell (favicon, manifest, …). */
    head?: string;
}

const CONFIG_ID = 'virtual:workbench/config';
const THEME_ID = 'virtual:workbench/theme.css';
const EMPTY_THEME = fileURLToPath(new URL('./empty.css', import.meta.url));

/** The optional keys of the configuration: the module exports them anyway, `undefined` when not set. */
const OPTIONAL: Record<'fonts', undefined> = {
    fonts: undefined,
};

/** The source of `virtual:workbench/config`: one named export for every key of the configuration. */
export function configModule(config: ResolvedConfig): string {
    return Object.entries({ ...OPTIONAL, ...config })
        .map(([key, value]) => `export const ${key} = ${literal(value)};`)
        .join('\n');
}

/**
 * The project side of the workbench, as modules of the pages:
 * - `virtual:workbench/config`: the configuration, with its defaults, as named exports;
 * - `virtual:workbench/theme.css`: the stylesheet of the project, imported by the preview and by the docs.
 */
export default function configPlugin(options: ConfigPluginOptions): Plugin {
    const config = resolveConfig(options.config);
    return {
        name: 'workbench-config',

        config(config) {
            // An alias and not a virtual module: CSS `@import` resolves it too. From the root, not from the importer.
            const theme = options.theme ? resolve(config.root ?? process.cwd(), options.theme) : EMPTY_THEME;
            return { resolve: { alias: [{ find: THEME_ID, replacement: theme }] } };
        },

        resolveId: {
            filter: { id: /^virtual:workbench\/config$/ },
            handler(id) {
                return `\0${id}`;
            },
        },

        load: {
            filter: { id: /^\0virtual:workbench\/config$/ },
            handler(id) {
                if (id === `\0${CONFIG_ID}`) {
                    return configModule(config);
                }
            },
        },

        transformIndexHtml: {
            order: 'pre',
            handler(html) {
                // Only the shell: the preview has its own title.
                if (!html.includes('<wb-app')) {
                    return html;
                }
                // Replacer functions: a `$` of the title or of the head is not a pattern of the replacement.
                return html
                    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(config.title)}</title>`)
                    .replace('</head>', () => `${options.head ?? ''}</head>`);
            },
        },
    };
}
