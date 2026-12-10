import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { globSync } from 'tinyglobby';
import { parseSync } from 'vite';
import { combineTags, isExportStory, sortExports } from './compose.js';
import { storyId, storyNameFromExport } from './ids.js';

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
 * @property {Record<string, unknown>} fields The static fields of the meta, also the ones of the tools that extend it
 * (`MetaExtensions`): the ones whose value is a literal (a string, an array of them…), also through a constant.
 * @property {{ exportName: string; name: string; tags: string[]; fields: Record<string, unknown> }[]} stories The stories,
 * with their static fields (`StoryExtensions`).
 */

/**
 * @typedef {Object} CollectedExports
 * @property {Map<string, Node>} declarations
 * @property {Map<string, Node>} exportsMap The named exports, without the meta, with their initializer.
 * @property {Node} defaultNode
 */

const UNRESOLVED = Symbol('unresolved');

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
            node.type === 'TSNonNullExpression' ||
            node.type === 'ParenthesizedExpression')
    ) {
        node = node.expression;
    }
    return node;
}

/**
 * Follow the identifiers to the initializer of their declaration (`export default meta`, `{ title }`).
 * @param {Node} input
 * @param {Map<string, Node>} declarations
 * @returns {Node}
 */
function resolve(input, declarations) {
    let node = unwrap(input);
    // A limit, against `const a = b; const b = a;`.
    for (let depth = 0; node?.type === 'Identifier' && depth < 10; depth++) {
        node = unwrap(declarations.get(node.name));
    }
    return node;
}

/**
 * Statically evaluate string literals, regular expressions, template literals without expressions and arrays of them, also through the
 * identifiers of constants.
 * @param {Node} input
 * @param {Map<string, Node>} declarations
 * @returns {unknown}
 */
function literal(input, declarations) {
    const node = resolve(input, declarations);
    switch (node?.type) {
        case 'Literal':
            return node.regex ? new RegExp(node.regex.pattern, node.regex.flags) : node.value;
        case 'TemplateLiteral':
            return node.expressions.length
                ? UNRESOLVED
                : node.quasis.map((/** @type {Node} */ q) => q.value.cooked).join('');
        case 'ArrayExpression': {
            const items = node.elements.map((/** @type {Node} */ item) => literal(item, declarations));
            return items.includes(UNRESOLVED) ? UNRESOLVED : items;
        }
        default:
            return UNRESOLVED;
    }
}

/**
 * @param {Node} input
 * @param {Map<string, Node>} declarations
 * @returns {Record<string, unknown>}
 */
function readProps(input, declarations) {
    /** @type {Record<string, unknown>} */
    const result = {};
    const node = resolve(input, declarations);
    if (node?.type !== 'ObjectExpression') {
        return result;
    }
    for (const prop of node.properties) {
        if (prop.type !== 'Property' || prop.computed) {
            continue;
        }
        const key = prop.key.name ?? prop.key.value;
        const value = literal(prop.value, declarations);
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
 * Collect the top level declarations, the named exports (with their initializer) and the default export. The
 * declarations are collected first: an `export { Story }` can come before `const Story = {}`. The meta is not a story,
 * also when it is a named export too (`export const meta = {}; export default meta;`). The exports of other modules
 * (`export { Story } from './other.stories'`) are not read: they are not stories of this module.
 * @param {Node} program
 * @returns {CollectedExports}
 */
function collectExports(program) {
    /** @type {Map<string, Node>} */
    const declarations = new Map();
    for (const statement of program.body) {
        const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
        if (node?.type === 'VariableDeclaration') {
            for (const decl of node.declarations) {
                if (decl.id.type === 'Identifier') {
                    declarations.set(decl.id.name, decl.init);
                }
            }
        }
    }

    /** @type {Map<string, Node>} */
    const exportsMap = new Map();
    /** @type {Node} */
    let defaultNode;
    for (const node of program.body) {
        if (node.type === 'ExportDefaultDeclaration') {
            defaultNode = node.declaration;
        } else if (node.type === 'ExportNamedDeclaration' && !node.source) {
            const decl = node.declaration;
            if (decl?.type === 'VariableDeclaration') {
                for (const d of decl.declarations) {
                    if (d.id.type === 'Identifier') {
                        exportsMap.set(d.id.name, d.init);
                    }
                }
            } else if (decl?.type === 'FunctionDeclaration' && decl.id) {
                exportsMap.set(decl.id.name, undefined);
            } else if (!decl) {
                for (const spec of node.specifiers) {
                    const local = spec.local.name ?? spec.local.value;
                    const exported = spec.exported.name ?? spec.exported.value;
                    if (exported === 'default') {
                        defaultNode = spec.local;
                    } else {
                        exportsMap.set(exported, declarations.get(local));
                    }
                }
            }
        }
    }

    // The initializer of the meta is the same node for every export of its binding.
    const meta = unwrap(defaultNode)?.type === 'Identifier' ? declarations.get(unwrap(defaultNode).name) : undefined;
    if (meta) {
        for (const [exportName, node] of exportsMap) {
            if (node === meta) {
                exportsMap.delete(exportName);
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
    const meta =
        /** @type {Pick<ComponentAnnotations, 'title' | 'id' | 'tags' | 'includeStories' | 'excludeStories'>} */ (
            readProps(defaultNode, declarations)
        );
    const order = literal(exportsMap.get('__namedExportsOrder'), declarations);

    /** @type {ParsedCsf['stories']} */
    const stories = [];
    for (const exportName of sortExports([...exportsMap.keys()], order)) {
        if (!isExportStory(exportName, meta)) {
            continue;
        }
        const props = readProps(exportsMap.get(exportName), declarations);
        stories.push({
            exportName,
            name: typeof props.name === 'string' ? props.name : storyNameFromExport(exportName),
            tags: Array.isArray(props.tags) ? /** @type {string[]} */ (props.tags) : [],
            fields: props,
        });
    }

    return { title: meta.title, id: meta.id, tags: meta.tags ?? [], fields: meta, stories };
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
    /** @type {IndexEntry[]} */
    const entries = [];
    /** @type {string[]} */
    const importPaths = [];
    for (const file of globSync(stories, { cwd: root, absolute: true }).sort()) {
        const module = readStoriesModule(root, file);
        if (module) {
            importPaths.push(module.importPath);
            entries.push(...module.entries);
        }
    }
    return { entries, importPaths };
}

/**
 * The entries of the stories of a module, without running it: `undefined`, with a warning, when it cannot be parsed or
 * its title is not static.
 * @param {string} root
 * @param {string} file
 * @returns {{ importPath: string; entries: IndexEntry[] } | undefined}
 */
export function readStoriesModule(root, file) {
    const importPath = toImportPath(root, file);
    /** @type {ParsedCsf | undefined} */
    let parsed;
    try {
        parsed = parseCsf(file, readFileSync(file, 'utf8'));
    } catch (err) {
        console.warn(`[csf] ${/** @type {Error} */ (err).message}`);
        return undefined;
    }
    if (!parsed?.title) {
        console.warn(`[csf] ${importPath}: missing static "title", skipped.`);
        return undefined;
    }
    return { importPath, entries: storyEntries({ ...parsed, title: parsed.title }, importPath) };
}

/**
 * The entries of the stories of a parsed module, in the order of the module.
 * @param {ParsedCsf & { title: string }} parsed
 * @param {string} importPath
 * @returns {IndexEntry[]}
 */
export function storyEntries(parsed, importPath) {
    return parsed.stories.map((story) => ({
        id: storyId({ id: parsed.id, title: parsed.title }, story.exportName),
        type: 'story',
        title: parsed.title,
        name: story.name,
        importPath,
        exportName: story.exportName,
        tags: combineTags(parsed.tags, story.tags),
    }));
}
