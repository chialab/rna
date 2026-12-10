import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { mdxFromMarkdown } from 'mdast-util-mdx';
import { mdxjs } from 'micromark-extension-mdxjs';
import { globSync } from 'tinyglobby';
import { toId } from './ids.js';
import { parseCsf, toImportPath } from './indexer.js';

/**
 * @import { Nodes } from 'mdast'
 * @import { MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx'
 * @import { IndexEntry } from './types.js'
 */

/**
 * @typedef {Object} ParsedMdx
 * @property {string} [title] `<Meta title="..." />`
 * @property {string} [of] Import specifier of the stories module of `<Meta of={Stories} />`.
 * @property {Record<string, string>} namespaces Import specifiers of every `import * as X from '...'` namespace.
 * @property {string[]} tags `<Meta tags={['...']} />`
 */

/**
 * ESTree nodes of the imports and of the expressions of the attributes of an MDX page, untyped here.
 * @typedef {any} EstreeNode
 */

/**
 * The value of an ESTree expression made of literals: a string, a template literal without expressions, an array of
 * them. `undefined` for anything else.
 * @param {EstreeNode} node
 * @returns {unknown}
 */
function literal(node) {
    switch (node?.type) {
        case 'Literal':
            return node.value;
        case 'TemplateLiteral':
            return node.expressions.length
                ? undefined
                : node.quasis.map((/** @type {EstreeNode} */ quasi) => quasi.value.cooked).join('');
        case 'ArrayExpression':
            return node.elements.map(literal);
        default:
            return undefined;
    }
}

/**
 * The first `<Meta>` element of the page.
 * @param {Nodes} node
 * @returns {MdxJsxFlowElement | MdxJsxTextElement | undefined}
 */
function findMeta(node) {
    if ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.name === 'Meta') {
        return node;
    }
    if ('children' in node) {
        for (const child of node.children) {
            const meta = findMeta(child);
            if (meta) {
                return meta;
            }
        }
    }
    return undefined;
}

/**
 * Read the `<Meta>` element and the namespace imports of an MDX page, without compiling it: `<Meta of={Stories} />` or
 * `<Meta title="Home" />`. It throws when the page is not valid MDX.
 * @param {string} code
 * @returns {ParsedMdx}
 */
export function parseMdx(code) {
    const tree = fromMarkdown(code, { extensions: [mdxjs()], mdastExtensions: [mdxFromMarkdown()] });

    /** @type {Record<string, string>} */
    const namespaces = {};
    for (const node of tree.children) {
        if (node.type !== 'mdxjsEsm') {
            continue;
        }
        for (const statement of /** @type {EstreeNode} */ (node.data?.estree)?.body ?? []) {
            if (statement.type !== 'ImportDeclaration') {
                continue;
            }
            for (const specifier of statement.specifiers) {
                if (specifier.type === 'ImportNamespaceSpecifier') {
                    namespaces[specifier.local.name] = statement.source.value;
                }
            }
        }
    }

    /** @type {ParsedMdx} */
    const parsed = { namespaces, tags: [] };
    for (const attribute of findMeta(tree)?.attributes ?? []) {
        if (attribute.type !== 'mdxJsxAttribute') {
            continue;
        }
        const { name, value } = attribute;
        /** @type {EstreeNode} */
        const expression =
            typeof value === 'object'
                ? /** @type {EstreeNode} */ (value?.data?.estree)?.body[0]?.expression
                : undefined;
        const resolved = typeof value === 'string' ? value : literal(expression);
        if (name === 'title' && typeof resolved === 'string') {
            parsed.title = resolved;
        } else if (name === 'tags' && Array.isArray(resolved)) {
            parsed.tags = resolved.filter((tag) => typeof tag === 'string');
        } else if (name === 'of' && expression?.type === 'Identifier') {
            parsed.of = namespaces[expression.name];
        }
    }
    return parsed;
}

const EXTENSIONS = ['', '.tsx', '.ts', '.jsx', '.js'];

/**
 * The file of a relative import of a page, if it is a script.
 * @param {string} from
 * @param {string} specifier
 * @returns {string | undefined}
 */
function resolveModule(from, specifier) {
    if (!specifier.startsWith('.')) {
        return undefined;
    }
    const base = resolve(dirname(from), specifier);
    return EXTENSIONS.map((extension) => `${base}${extension}`).find(
        (file) => existsSync(file) && /\.[jt]sx?$/.test(file)
    );
}

/**
 * The entries of the MDX pages found by the globs, in the order of their paths. The title of a page is the one of its
 * `<Meta>`, or the one of the stories module of `<Meta of={...} />`; its tags are the ones of the meta of that module and
 * the ones of its `<Meta>`; the modules it imports as namespaces are its `related` stories
 * (`<Canvas of={Stories.Primary} />`). A page without a title is left out, with a warning; a page that is not valid MDX
 * is an error.
 * @param {string} root
 * @param {string[]} docs
 * @returns {IndexEntry[]}
 */
export function buildDocsIndex(root, docs) {
    /** @type {IndexEntry[]} */
    const entries = [];
    for (const file of globSync(docs, { cwd: root, absolute: true }).sort()) {
        const importPath = toImportPath(root, file);
        /** @type {ParsedMdx} */
        let parsed;
        try {
            parsed = parseMdx(readFileSync(file, 'utf8'));
        } catch (error) {
            throw new Error(`Unable to parse ${importPath}: ${/** @type {Error} */ (error).message}`, { cause: error });
        }
        const related = Object.values(parsed.namespaces)
            .map((specifier) => resolveModule(file, specifier))
            .filter((resolved) => resolved !== undefined)
            .map((resolved) => toImportPath(root, resolved));
        let title = parsed.title;
        let tags = parsed.tags;
        if (parsed.of) {
            const target = resolveModule(file, parsed.of);
            /** @type {ReturnType<typeof parseCsf>} */
            let meta;
            try {
                meta = target ? parseCsf(target, readFileSync(target, 'utf8')) : undefined;
            } catch (error) {
                // A stories module with a syntax error (while it is edited): the page comes back once it is fixed.
                console.warn(`[csf] ${importPath}: ${/** @type {Error} */ (error).message}, skipped.`);
                continue;
            }
            title ||= meta?.title;
            // As in Storybook, the page of the stories has the tags of their meta too (`deprecated`, `stable`…).
            tags = [...new Set([...(meta?.tags ?? []), ...parsed.tags])];
        }
        if (!title) {
            console.warn(`[csf] ${importPath}: the page has no title (\`<Meta title="…" />\`), skipped.`);
            continue;
        }
        entries.push({
            id: toId(title, 'Docs'),
            type: 'docs',
            title,
            name: 'Docs',
            importPath,
            tags,
            related,
        });
    }
    return entries;
}
