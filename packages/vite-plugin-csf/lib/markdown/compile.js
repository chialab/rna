import { fileURLToPath } from 'node:url';
import { createProcessor } from '@mdx-js/mdx';
import { normalizePath } from 'vite';
import { literal } from '../plugin.js';
import remarkDocs from './remark-docs.js';
import { escapeRegExp } from './utils.js';

/**
 * @import { Plugin } from 'vite'
 */

/**
 * An mdast node: the types of mdast are not a dependency of the package.
 * @typedef {any} Node
 */

/**
 * The elements whose API a page shows (`<ArgTypes of="tag" />`), in `file.data.argTypes`: the page loads them before
 * it renders. `true` when one of them is not a literal (`of={tag}`): the page loads them all.
 * @returns {(tree: Node, file: { data: Record<string, unknown> }) => void}
 */
function remarkArgTypes() {
    return (tree, file) => {
        /** @type {Set<string>} */
        const tags = new Set();
        let all = false;
        /** @param {Node} node */
        const visit = (node) => {
            if ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.name === 'ArgTypes') {
                const of = node.attributes?.find(
                    (/** @type {Node} */ attribute) => attribute.type !== 'mdxJsxAttribute' || attribute.name === 'of'
                );
                if (of?.type === 'mdxJsxAttribute' && typeof of.value === 'string') {
                    tags.add(of.value);
                } else if (of) {
                    all = true;
                }
            }
            for (const child of node.children ?? []) {
                visit(child);
            }
        };
        visit(tree);
        file.data.argTypes = all || [...tags];
    };
}

const HELPERS = normalizePath(fileURLToPath(new URL('./markdown.js', import.meta.url)));
/** The JSX runtime of React, from this package: the projects of the pages do not depend on React. */
const JSX_SOURCE = normalizePath(fileURLToPath(new URL('./react', import.meta.url)));

/**
 * Compile the MDX pages to modules whose default export is their markdown.
 * @param {string} blocks Module whose named exports are the components of the pages (MDX `components`): the ones a
 * page uses without importing them, written as React components that return markdown. It exports `loadArgTypes`, and
 * `__useBlocks(variant)` when the pages have variants: the page module exports `render(variant)`, its markdown with the
 * blocks of a variant, and its markdown with the default blocks as its default export.
 * @param {string[]} [aliases] Modules imported by the pages that are replaced by the blocks.
 * @returns {Plugin}
 */
export default function mdxPlugin(blocks, aliases = []) {
    // One processor for all the pages: its options do not change, and it is set up (frozen) by its first page only.
    const processor = createProcessor({ remarkPlugins: [remarkDocs, remarkArgTypes], jsxImportSource: JSX_SOURCE });
    return {
        name: 'csf-markdown-compile',

        enforce: 'pre',

        resolveId: {
            filter: { id: aliases.length ? new RegExp(`^(${aliases.map(escapeRegExp).join('|')})$`) : /^$/ },
            handler(id, importer) {
                return importer?.endsWith('.mdx') && aliases.includes(id) ? this.resolve(blocks, importer) : null;
            },
        },

        transform: {
            filter: { id: /\.mdx$/ },
            async handler(value, path) {
                const compiled = await processor.process({ path, value });
                const argTypes = /** @type {string[] | true} */ (compiled.data.argTypes);
                return `import { renderToString } from ${literal(HELPERS)};
import * as __components from ${literal(blocks)};
${String(compiled.value).replace(/export\s+default\s+function\s+MDXContent\s*\(/, 'function MDXContent(')}

await __components.loadArgTypes(${argTypes === true ? '' : literal(argTypes)});

/** The markdown of the page, with the blocks of the given variant (the default ones without it). */
export function render(variant) {
    __components.__useBlocks?.(variant);
    try {
        return renderToString(MDXContent({ components: { ...__components } }));
    } finally {
        __components.__useBlocks?.();
    }
}

export default render();
`;
            },
        },
    };
}
