import { fileURLToPath } from 'node:url';
import { compile } from '@mdx-js/mdx';
import { normalizePath } from 'vite';
import { escapeRegExp, literal } from './utils.js';

/**
 * @import { CompileOptions as MdxOptions } from '@mdx-js/mdx'
 * @import { Plugin } from 'vite'
 */

/**
 * @typedef {Object} CompileOptions
 * @property {MdxOptions['remarkPlugins']} [remarkPlugins] Remark plugins of the pages.
 * @property {string} [components] Module whose named exports are the components of the pages (MDX `components`): the
 * ones a page uses without importing them, written as React components that return markdown.
 * @property {Record<string, string>} [aliases] Modules imported by the pages, replaced by others
 * (`{ 'my-docs/blocks': '/abs/blocks.js' }`).
 */

const HELPERS = normalizePath(fileURLToPath(new URL('./markdown.js', import.meta.url)));
/** The JSX runtime of React, from this package: the projects of the pages do not depend on React. */
const JSX_SOURCE = normalizePath(fileURLToPath(new URL('./react', import.meta.url)));

/**
 * Compile the MDX pages to modules whose default export is their markdown.
 * @param {CompileOptions} options
 * @returns {Plugin}
 */
export default function mdxPlugin(options) {
    const aliases = options.aliases ?? {};
    const names = Object.keys(aliases);
    return {
        name: 'csf-markdown-compile',

        enforce: 'pre',

        resolveId: {
            filter: { id: names.length ? new RegExp(`^(${names.map(escapeRegExp).join('|')})$`) : /^$/ },
            handler(id, importer) {
                const alias = importer?.endsWith('.mdx') ? aliases[id] : undefined;
                return alias ? this.resolve(alias, importer) : null;
            },
        },

        transform: {
            filter: { id: /\.mdx$/ },
            async handler(value, path) {
                const compiled = await compile(
                    { path, value },
                    { remarkPlugins: options.remarkPlugins, jsxImportSource: JSX_SOURCE }
                );
                const components = options.components
                    ? `import * as __components from ${literal(options.components)};`
                    : 'const __components = {};';
                return `import { renderToString } from ${literal(HELPERS)};
${components}
${String(compiled.value).replace(/export\s+default\s+function\s+MDXContent\s*\(/, 'function MDXContent(')}

export default renderToString(MDXContent({ components: { ...__components } })).replace(/\\n{2,}/gm, '\\n\\n');
`;
            },
        },
    };
}
