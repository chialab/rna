import { fileURLToPath } from 'node:url';
import { createProcessor } from '@mdx-js/mdx';
import { normalizePath } from 'vite';
import { findMeta } from '../mdx.js';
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

const STORIES_MODULE = /\.stories(?:\.[cm]?[jt]sx?)?$/;

/**
 * The names of the stories modules that a page imports (`import * as Stories from './button.stories'`), in
 * `file.data.stories`: the page registers them before it renders, so that a `<Canvas>` shows the stories of all of them.
 * @returns {(tree: Node, file: { data: Record<string, unknown> }) => void}
 */
function remarkStories() {
    return (tree, file) => {
        file.data.stories = tree.children
            .flatMap((/** @type {Node} */ node) => (node.type === 'mdxjsEsm' ? (node.data?.estree?.body ?? []) : []))
            .filter(
                (/** @type {Node} */ statement) =>
                    statement.type === 'ImportDeclaration' && STORIES_MODULE.test(statement.source.value)
            )
            .flatMap((/** @type {Node} */ statement) => statement.specifiers)
            .filter((/** @type {Node} */ specifier) => specifier.type === 'ImportNamespaceSpecifier')
            .map((/** @type {Node} */ specifier) => specifier.local.name);
    };
}

/**
 * The file of a page, as the compiler gives it to its plugins: it fails with a message at a place of the page.
 * @typedef {{ fail: (reason: string, options: { place?: Node; ruleId: string; source: string }) => never }} CompiledFile
 */

/**
 * The index of the pages reads the namespace imports of a page up to its `<Meta />` (`parseMdx`), for the stories of its
 * `of` and the stories it shows: one after it is an error, which names the import to move.
 * @returns {(tree: Node, file: CompiledFile) => void}
 */
function remarkImportsBeforeMeta() {
    return (tree, file) => {
        const meta = findMeta(tree);
        const offset = meta?.position?.start.offset;
        if (offset === undefined) {
            return;
        }
        for (const node of tree.children) {
            if (node.type !== 'mdxjsEsm' || node.position.start.offset < offset) {
                continue;
            }
            for (const statement of node.data?.estree?.body ?? []) {
                const namespace =
                    statement.type === 'ImportDeclaration' &&
                    statement.specifiers.find(
                        (/** @type {Node} */ specifier) => specifier.type === 'ImportNamespaceSpecifier'
                    );
                if (namespace) {
                    file.fail(
                        `Move \`import * as ${namespace.local.name} from '${statement.source.value}'\` before \`<Meta>\`: the index of the pages reads the imports up to it.`,
                        { place: node.position, ruleId: 'import-after-meta', source: '@chialab/vite-plugin-csf' }
                    );
                }
            }
        }
    };
}

const HELPERS = normalizePath(fileURLToPath(new URL('./markdown.js', import.meta.url)));
/** The JSX runtime of React, from this package: the projects of the pages do not depend on React. */
const JSX_SOURCE = normalizePath(fileURLToPath(new URL('./react', import.meta.url)));

/**
 * Compile the MDX pages to modules whose default export is their markdown.
 * @param {string} blocks Module whose named exports are the components of the pages (MDX `components`): the ones a
 * page uses without importing them, written as React components that return markdown. It exports `loadArgTypes`,
 * `registerStories`, and `__useBlocks(variant)` when the pages have variants: the page module exports `render(variant)`,
 * its markdown with the blocks of a variant, and its markdown with the default blocks as its default export.
 * @param {string[]} [aliases] Modules imported by the pages that are replaced by the blocks.
 * @returns {Plugin}
 */
export default function mdxPlugin(blocks, aliases = []) {
    // One processor for all the pages: its options do not change, and it is set up (frozen) by its first page only.
    const processor = createProcessor({
        remarkPlugins: [remarkImportsBeforeMeta, remarkDocs, remarkArgTypes, remarkStories],
        jsxImportSource: JSX_SOURCE,
    });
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
                const stories = /** @type {string[]} */ (compiled.data.stories);
                return `import { renderToString } from ${literal(HELPERS)};
import * as __components from ${literal(blocks)};
${String(compiled.value).replace(/export\s+default\s+function\s+MDXContent\s*\(/, 'function MDXContent(')}

await __components.loadArgTypes(${argTypes === true ? '' : literal(argTypes)});
${stories.map((name) => `__components.registerStories(${name});`).join('\n')}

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
