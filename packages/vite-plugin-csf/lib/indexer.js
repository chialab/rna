import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { parseSync } from 'rolldown/utils';
import { globSync } from 'tinyglobby';
import { isExportStory, sortExports } from './compose.js';
import { storyNameFromExport, toId } from './ids.js';

/**
 * @import { ComponentAnnotations, IndexEntry } from './types.js'
 */

/**
 * ESTree nodes from oxc, untyped here.
 * @typedef {any} Node
 */

/**
 * @typedef {Object} ParsedCsf
 * @property {string} [title]
 * @property {string} [id]
 * @property {string[]} tags
 * @property {{ exportName: string; name: string; tags: string[] }[]} stories
 */

/**
 * @typedef {Object} CollectedExports
 * @property {Map<string, Node>} declarations
 * @property {Map<string, Node>} exportsMap
 * @property {Node} defaultNode
 */

const UNRESOLVED = Symbol('unresolved');

/**
 * Statically evaluate string literals, regular expressions, template literals without expressions and arrays of them.
 * @param {Node} node
 * @returns {unknown}
 */
function literal(node) {
    switch (node?.type) {
        case 'Literal':
            return node.regex ? new RegExp(node.regex.pattern, node.regex.flags) : node.value;
        case 'TemplateLiteral':
            return node.expressions.length
                ? UNRESOLVED
                : node.quasis.map((/** @type {Node} */ q) => q.value.cooked).join('');
        case 'ArrayExpression': {
            const items = node.elements.map(literal);
            return items.includes(UNRESOLVED) ? UNRESOLVED : items;
        }
        default:
            return UNRESOLVED;
    }
}

/**
 * @param {Node} input
 * @returns {Node}
 */
function unwrap(input) {
    let node = input;
    while (
        node &&
        (node.type === 'TSAsExpression' ||
            node.type === 'TSSatisfiesExpression' ||
            node.type === 'ParenthesizedExpression')
    ) {
        node = node.expression;
    }
    return node;
}

/**
 * @param {Node} input
 * @returns {Record<string, unknown>}
 */
function readProps(input) {
    /** @type {Record<string, unknown>} */
    const result = {};
    const node = unwrap(input);
    if (node?.type !== 'ObjectExpression') {
        return result;
    }
    for (const prop of node.properties) {
        if (prop.type !== 'Property' || prop.computed) {
            continue;
        }
        const key = prop.key.name ?? prop.key.value;
        const value = literal(prop.value);
        if (value !== UNRESOLVED) {
            result[key] = value;
        }
    }
    return result;
}

/**
 * Parse a module, throwing on syntax errors.
 * @param {string} fileName
 * @param {string} code
 * @returns {Node}
 */
function parse(fileName, code) {
    const { program, errors } = parseSync(fileName, code);
    if (errors.length) {
        throw new Error(`Unable to parse ${fileName}: ${errors[0]?.message}`);
    }
    return program;
}

/**
 * Collect top level declarations, named exports (with their initializer) and the default export.
 * @param {Node} program
 * @returns {CollectedExports}
 */
function collectExports(program) {
    /** @type {Map<string, Node>} */
    const declarations = new Map();
    /** @type {Map<string, Node>} */
    const exportsMap = new Map();
    /** @type {Node} */
    let defaultNode;

    for (const node of program.body) {
        if (node.type === 'VariableDeclaration') {
            for (const decl of node.declarations) {
                if (decl.id.type === 'Identifier') {
                    declarations.set(decl.id.name, decl.init);
                }
            }
        } else if (node.type === 'ExportDefaultDeclaration') {
            defaultNode = node.declaration;
        } else if (node.type === 'ExportNamedDeclaration') {
            const decl = node.declaration;
            if (decl?.type === 'VariableDeclaration') {
                for (const d of decl.declarations) {
                    if (d.id.type === 'Identifier') {
                        declarations.set(d.id.name, d.init);
                        exportsMap.set(d.id.name, d.init);
                    }
                }
            } else if (decl?.type === 'FunctionDeclaration' && decl.id) {
                exportsMap.set(decl.id.name, undefined);
            } else if (!decl) {
                for (const spec of node.specifiers) {
                    const local = spec.local.name ?? spec.local.value;
                    exportsMap.set(spec.exported.name ?? spec.exported.value, declarations.get(local));
                }
            }
        }
    }
    return { declarations, exportsMap, defaultNode };
}

/** @type {Map<string, { code: string; parsed: ParsedCsf | undefined }>} */
const parsedCache = new Map();

/**
 * Extract static metadata from a CSF3 module. The result is kept for the same code: the index is read by the plugins
 * that build on it too (the pages of the routes, the docs titles).
 * @param {string} fileName
 * @param {string} code
 * @returns {ParsedCsf | undefined}
 */
export function parseCsf(fileName, code) {
    const cached = parsedCache.get(fileName);
    if (cached?.code === code) {
        return cached.parsed;
    }
    const parsed = parseCsfCode(fileName, code);
    parsedCache.set(fileName, { code, parsed });
    return parsed;
}

/**
 * @param {string} fileName
 * @param {string} code
 * @returns {ParsedCsf | undefined}
 */
function parseCsfCode(fileName, code) {
    const program = parse(fileName, code);

    const { declarations, exportsMap, defaultNode } = collectExports(program);

    if (!defaultNode) {
        return undefined;
    }
    const metaNode = defaultNode.type === 'Identifier' ? declarations.get(defaultNode.name) : defaultNode;
    const meta =
        /** @type {Pick<ComponentAnnotations, 'title' | 'id' | 'tags' | 'includeStories' | 'excludeStories'>} */ (
            readProps(metaNode)
        );
    const order = literal(exportsMap.get('__namedExportsOrder'));

    /** @type {ParsedCsf['stories']} */
    const stories = [];
    for (const exportName of sortExports([...exportsMap.keys()], order)) {
        if (!isExportStory(exportName, meta)) {
            continue;
        }
        const props = readProps(exportsMap.get(exportName));
        stories.push({
            exportName,
            name: typeof props.name === 'string' ? props.name : storyNameFromExport(exportName),
            tags: Array.isArray(props.tags) ? /** @type {string[]} */ (props.tags) : [],
        });
    }

    return { title: meta.title, id: meta.id, tags: meta.tags ?? [], stories };
}

/**
 * @param {string} code
 * @param {number} column
 * @returns {string}
 */
const dedent = (code, column) =>
    code
        .split('\n')
        .map((line, index) => (index === 0 ? line : line.replace(new RegExp(`^ {0,${column}}`), '')))
        .join('\n');

/**
 * Source code of each story: the `render` function when there is one, the whole story object otherwise.
 * Static, like the index: stories are not executed.
 * @param {string} fileName
 * @param {string} code
 * @returns {Record<string, string>}
 */
export function extractSources(fileName, code) {
    const program = parse(fileName, code);
    const { exportsMap } = collectExports(program);
    /** @type {Record<string, string>} */
    const sources = {};
    for (const [exportName, init] of exportsMap) {
        if (!init) {
            continue;
        }
        const target = unwrap(init);
        const render =
            target?.type === 'ObjectExpression'
                ? target.properties.find(
                      (/** @type {Node} */ prop) =>
                          prop.type === 'Property' && (prop.key?.name ?? prop.key?.value) === 'render'
                  )?.value
                : undefined;
        const node = render ?? init;
        const lineStart = code.lastIndexOf('\n', node.start) + 1;
        const indent = code.slice(lineStart).match(/^ */)?.[0].length ?? 0;
        sources[exportName] = dedent(code.slice(node.start, node.end), indent);
    }
    return sources;
}

/**
 * `/packages/foo/src/foo.stories.tsx`: the path of a file from the Vite root, as the browser imports it.
 * @param {string} root
 * @param {string} file
 * @returns {string}
 */
export const toImportPath = (root, file) => `/${relative(root, file).replaceAll('\\', '/')}`;

/**
 * The static index of the stories found by the globs: one entry per story, without running the modules, and the import
 * paths of the stories modules.
 * @param {string} root
 * @param {string[]} stories
 * @returns {{ entries: IndexEntry[]; importPaths: string[] }}
 */
export function buildStoriesIndex(root, stories) {
    const files = globSync(stories, { cwd: root, absolute: true }).sort();
    /** @type {IndexEntry[]} */
    const entries = [];
    /** @type {string[]} */
    const importPaths = [];
    for (const file of files) {
        const importPath = toImportPath(root, file);
        /** @type {ParsedCsf | undefined} */
        let parsed;
        try {
            parsed = parseCsf(file, readFileSync(file, 'utf8'));
        } catch (err) {
            console.warn(`[csf] ${/** @type {Error} */ (err).message}`);
            continue;
        }
        if (!parsed?.title) {
            console.warn(`[csf] ${importPath}: missing static "title", skipped.`);
            continue;
        }
        importPaths.push(importPath);
        for (const story of parsed.stories) {
            entries.push({
                id: toId(parsed.id ?? parsed.title, storyNameFromExport(story.exportName)),
                type: 'story',
                title: parsed.title,
                name: story.name,
                importPath,
                exportName: story.exportName,
                tags: [...new Set([...parsed.tags, ...story.tags])],
            });
        }
    }
    return { entries, importPaths };
}
