import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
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
 * @property {'csf3' | 'csf4'} format The format of the module: a default export with the meta and the stories as named
 * exports (CSF 3), or a meta created with `preview.meta()` and stories created with `meta.story()` (CSF 4).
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
 * @property {Set<string>} imports The names the module imports.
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
 * identifiers of constants. `UNRESOLVED` for anything else.
 * @param {Node} input
 * @param {Map<string, Node>} [declarations]
 * @returns {unknown}
 */
export function staticValue(input, declarations = new Map()) {
    const node = resolve(input, declarations);
    switch (node?.type) {
        case 'Literal':
            return node.regex ? new RegExp(node.regex.pattern, node.regex.flags) : node.value;
        case 'TemplateLiteral':
            return node.expressions.length
                ? UNRESOLVED
                : node.quasis.map((/** @type {Node} */ q) => q.value.cooked).join('');
        case 'ArrayExpression': {
            const items = node.elements.map((/** @type {Node} */ item) => staticValue(item, declarations));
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
        const value = staticValue(prop.value, declarations);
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
    /** @type {Set<string>} */
    const imports = new Set();
    for (const statement of program.body) {
        if (statement.type === 'ImportDeclaration' && statement.importKind !== 'type') {
            for (const specifier of statement.specifiers) {
                if (specifier.importKind !== 'type') {
                    imports.add(specifier.local.name);
                }
            }
        }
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
    return { declarations, exportsMap, defaultNode, imports };
}

/**
 * A call as `object.method(argument)`.
 * @param {Node} input
 * @returns {{ node: Node; object: Node; method: string; argument: Node } | undefined}
 */
function memberCall(input) {
    const node = unwrap(input);
    if (node?.type !== 'CallExpression') {
        return undefined;
    }
    const callee = unwrap(node.callee);
    if (callee?.type !== 'MemberExpression' || callee.computed || callee.property?.type !== 'Identifier') {
        return undefined;
    }
    return { node, object: unwrap(callee.object), method: callee.property.name, argument: node.arguments[0] };
}

/**
 * Whether a name is the preview of the stories: something the module imports, or the result of a `definePreview(...)` of
 * the module itself.
 * @param {string} name
 * @param {Pick<CollectedExports, 'declarations' | 'imports'>} module
 * @returns {boolean}
 */
function isPreviewBinding(name, { declarations, imports }) {
    if (imports.has(name)) {
        return true;
    }
    const init = unwrap(declarations.get(name));
    return init?.type === 'CallExpression' && unwrap(init.callee)?.name === 'definePreview';
}

/**
 * The metas created with `preview.meta({...})` of a module (CSF 4): its top level declarations initialized with a call
 * of `meta` on the preview.
 * @param {Pick<CollectedExports, 'declarations' | 'imports'>} module
 * @returns {{ name: string; node: Node; argument: Node }[]}
 */
function findFactoryMetas(module) {
    /** @type {{ name: string; node: Node; argument: Node }[]} */
    const metas = [];
    for (const [name, init] of module.declarations) {
        const call = memberCall(init);
        if (
            call?.method === 'meta' &&
            call.object?.type === 'Identifier' &&
            isPreviewBinding(call.object.name, module)
        ) {
            metas.push({ name, node: init, argument: call.argument });
        }
    }
    return metas;
}

/**
 * The static fields of a story created with `meta.story({...})`, or with `story.extend({...})` (CSF 4), `undefined` for
 * anything else. An extension starts from the fields of the story it extends, but its name, as at runtime, and its tags
 * are the ones of the story and then its own. The story that a module imports is not read: only the extension is.
 * @param {Node} input
 * @param {{ metaName: string; module: Pick<CollectedExports, 'declarations' | 'imports'> }} context
 * @param {number} [depth]
 * @returns {Record<string, unknown> | undefined}
 */
function readFactoryStory(input, context, depth = 0) {
    const call = memberCall(input);
    if (!call || depth > 10) {
        return undefined;
    }
    const own = readProps(call.argument, context.module.declarations);
    if (call.method === 'story') {
        return call.object?.type === 'Identifier' && call.object.name === context.metaName ? own : undefined;
    }
    if (call.method !== 'extend') {
        return undefined;
    }
    /** @type {Record<string, unknown> | undefined} */
    let base;
    if (call.object?.type === 'Identifier') {
        const init = context.module.declarations.get(call.object.name);
        base = init
            ? readFactoryStory(init, context, depth + 1)
            : context.module.imports.has(call.object.name)
              ? {}
              : undefined;
    } else {
        base = readFactoryStory(call.object, context, depth + 1);
    }
    if (!base) {
        return undefined;
    }
    const { name: _name, ...inherited } = base;
    /** @type {Record<string, unknown>} */
    const fields = { ...inherited, ...own };
    if (Array.isArray(base.tags) || Array.isArray(own.tags)) {
        fields.tags = [...(Array.isArray(base.tags) ? base.tags : []), ...(Array.isArray(own.tags) ? own.tags : [])];
    }
    return fields;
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

    const module = collectExports(program);
    const { declarations, exportsMap, defaultNode } = module;

    const metas = findFactoryMetas(module);
    if (metas.length) {
        return parseFactoryModule(fileName, module, metas);
    }
    if (!defaultNode) {
        return undefined;
    }
    const meta =
        /** @type {Pick<ComponentAnnotations, 'title' | 'id' | 'tags' | 'includeStories' | 'excludeStories'>} */ (
            readProps(defaultNode, declarations)
        );
    const order = staticValue(exportsMap.get('__namedExportsOrder'), declarations);

    /** @type {ParsedCsf['stories']} */
    const stories = [];
    for (const exportName of sortExports([...exportsMap.keys()], order)) {
        if (!isExportStory(exportName, meta)) {
            continue;
        }
        stories.push(parsedStory(exportName, readProps(exportsMap.get(exportName), declarations)));
    }

    return { format: 'csf3', title: meta.title, id: meta.id, tags: meta.tags ?? [], fields: meta, stories };
}

/**
 * A story of a parsed module, from its static fields.
 * @param {string} exportName
 * @param {Record<string, unknown>} fields
 * @returns {ParsedCsf['stories'][number]}
 */
function parsedStory(exportName, fields) {
    return {
        exportName,
        name: typeof fields.name === 'string' ? fields.name : storyNameFromExport(exportName),
        tags: Array.isArray(fields.tags) ? /** @type {string[]} */ (fields.tags) : [],
        fields,
    };
}

/**
 * Extract static metadata from a CSF 4 module: the meta created with `preview.meta({...})`, and as stories the exports
 * created with `meta.story({...})` or `story.extend({...})`. The other exports are not stories (helpers, data), as in
 * Storybook, and `includeStories` and `excludeStories` of the meta leave out the stories too.
 * @param {string} fileName
 * @param {CollectedExports} module
 * @param {{ name: string; node: Node; argument: Node }[]} metas
 * @returns {ParsedCsf}
 */
function parseFactoryModule(fileName, module, metas) {
    if (module.defaultNode) {
        throw new Error(
            `${fileName}: the module has a default export and a meta created with preview.meta(): a module is CSF 3 or CSF 4, not both.`
        );
    }
    const [{ name: metaName, node: metaNode, argument }, ...others] = metas;
    if (others.length) {
        throw new Error(
            `${fileName}: more than one meta created with preview.meta(): ${metas.map((item) => item.name).join(', ')}.`
        );
    }
    const { declarations, exportsMap } = module;
    // The meta is not a story, also when it is a named export too (`export const meta = preview.meta({})`).
    for (const [exportName, node] of exportsMap) {
        if (node === metaNode) {
            exportsMap.delete(exportName);
        }
    }

    const meta =
        /** @type {Pick<ComponentAnnotations, 'title' | 'id' | 'tags' | 'includeStories' | 'excludeStories'>} */ (
            readProps(argument, declarations)
        );
    const order = staticValue(exportsMap.get('__namedExportsOrder'), declarations);

    /** @type {ParsedCsf['stories']} */
    const stories = [];
    for (const exportName of sortExports([...exportsMap.keys()], order)) {
        if (!isExportStory(exportName, meta)) {
            continue;
        }
        const fields = readFactoryStory(exportsMap.get(exportName), { metaName, module });
        if (fields) {
            stories.push(parsedStory(exportName, fields));
        }
    }

    return { format: 'csf4', title: meta.title, id: meta.id, tags: meta.tags ?? [], fields: meta, stories };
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
 * Whether a node is a function.
 * @param {Node} node
 * @returns {boolean}
 */
const isFunction = (node) => node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression';

/**
 * The `render` of a story object.
 * @param {Node} node
 * @returns {Node}
 */
const renderProperty = (node) =>
    node?.type === 'ObjectExpression'
        ? node.properties.find(
              (/** @type {Node} */ prop) => prop.type === 'Property' && (prop.key?.name ?? prop.key?.value) === 'render'
          )?.value
        : undefined;

/**
 * The `render` function of a story created with `meta.story(...)` or `story.extend(...)`: the one it was given, in its
 * annotations or as the function itself, or else the one of the story it extends.
 * @param {Node} input
 * @param {Map<string, Node>} declarations
 * @param {number} [depth]
 * @returns {Node}
 */
function factoryRender(input, declarations, depth = 0) {
    const call = memberCall(input);
    if (!call || (call.method !== 'story' && call.method !== 'extend') || depth > 10) {
        return undefined;
    }
    const argument = resolve(call.argument, declarations);
    const own = isFunction(argument) ? argument : renderProperty(argument);
    if (own || call.method === 'story') {
        return own;
    }
    return factoryRender(
        call.object?.type === 'Identifier' ? declarations.get(call.object.name) : call.object,
        declarations,
        depth + 1
    );
}

/**
 * The part of a story that its source shows: its `render`, or the story itself.
 * @param {Node} init The initializer of the export of the story.
 * @param {Map<string, Node>} declarations
 * @param {boolean} factory Whether the module is CSF 4.
 * @returns {Node}
 */
function sourceNode(init, declarations, factory) {
    if (!factory) {
        return renderProperty(unwrap(init)) ?? init;
    }
    const call = memberCall(init);
    if (!call || (call.method !== 'story' && call.method !== 'extend')) {
        return init;
    }
    return factoryRender(init, declarations) ?? resolve(call.argument, declarations) ?? init;
}

/**
 * Source code of each story: the `render` function when there is one, the whole story otherwise (the object of a story
 * of CSF 3, the annotations given to `meta.story(...)` or `story.extend(...)` of CSF 4: the ones that have no `render`
 * show the one of the story they extend). Static, like the index: stories are not executed.
 * @param {string} fileName
 * @param {string} code
 * @returns {Record<string, string>}
 */
export function extractSources(fileName, code) {
    const program = parse(fileName, code);
    const module = collectExports(program);
    const factory = findFactoryMetas(module).length > 0;
    /** @type {Record<string, string>} */
    const sources = {};
    for (const [exportName, init] of module.exportsMap) {
        if (!init) {
            continue;
        }
        const node = sourceNode(init, module.declarations, factory);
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
