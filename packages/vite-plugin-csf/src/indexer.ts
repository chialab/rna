import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { parseSync } from 'rolldown/utils';
import { globSync } from 'tinyglobby';
import { storyNameFromExport, toId } from './ids.ts';
import type { IndexEntry } from './types.ts';

// biome-ignore lint/suspicious/noExplicitAny: ESTree nodes from oxc are untyped here.
type Node = any;

const UNRESOLVED = Symbol('unresolved');

/** Statically evaluate string literals, template literals without expressions and arrays of them. */
function literal(node: Node): unknown {
    switch (node?.type) {
        case 'Literal':
            return node.value;
        case 'TemplateLiteral':
            return node.expressions.length ? UNRESOLVED : node.quasis.map((q: Node) => q.value.cooked).join('');
        case 'ArrayExpression': {
            const items = node.elements.map(literal);
            return items.includes(UNRESOLVED) ? UNRESOLVED : items;
        }
        default:
            return UNRESOLVED;
    }
}

function unwrap(input: Node): Node {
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

function readProps(input: Node): Record<string, unknown> {
    const result: Record<string, unknown> = {};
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

export interface ParsedCsf {
    title?: string;
    id?: string;
    tags: string[];
    stories: { exportName: string; name: string; tags: string[] }[];
}

interface CollectedExports {
    declarations: Map<string, Node>;
    exportsMap: Map<string, Node>;
    defaultNode: Node;
}

/** Parse a module, throwing on syntax errors. */
function parse(fileName: string, code: string): Node {
    const { program, errors } = parseSync(fileName, code);
    if (errors.length) {
        throw new Error(`Unable to parse ${fileName}: ${errors[0]?.message}`);
    }
    return program;
}

/** Collect top level declarations, named exports (with their initializer) and the default export. */
function collectExports(program: Node): CollectedExports {
    const declarations = new Map<string, Node>();
    const exportsMap = new Map<string, Node>();
    let defaultNode: Node;

    for (const node of program.body as Node[]) {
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

const parsedCache = new Map<string, { code: string; parsed: ParsedCsf | undefined }>();

/**
 * Extract static metadata from a CSF3 module. The result is kept for the same code: the index is read by the plugins
 * that build on it too (the pages of the routes, the docs titles).
 */
export function parseCsf(fileName: string, code: string): ParsedCsf | undefined {
    const cached = parsedCache.get(fileName);
    if (cached?.code === code) {
        return cached.parsed;
    }
    const parsed = parseCsfCode(fileName, code);
    parsedCache.set(fileName, { code, parsed });
    return parsed;
}

function parseCsfCode(fileName: string, code: string): ParsedCsf | undefined {
    const program = parse(fileName, code);

    const { declarations, exportsMap, defaultNode } = collectExports(program);

    if (!defaultNode) {
        return undefined;
    }
    const metaNode = defaultNode.type === 'Identifier' ? declarations.get(defaultNode.name) : defaultNode;
    const meta = readProps(metaNode) as { title?: string; id?: string; tags?: string[] };

    const stories: ParsedCsf['stories'] = [];
    for (const [exportName, init] of exportsMap) {
        if (exportName === 'default' || exportName.startsWith('__')) {
            continue;
        }
        const props = readProps(init);
        stories.push({
            exportName,
            name: typeof props.name === 'string' ? props.name : storyNameFromExport(exportName),
            tags: Array.isArray(props.tags) ? (props.tags as string[]) : [],
        });
    }

    return { title: meta.title, id: meta.id, tags: meta.tags ?? [], stories };
}

const dedent = (code: string, column: number): string =>
    code
        .split('\n')
        .map((line, index) => (index === 0 ? line : line.replace(new RegExp(`^ {0,${column}}`), '')))
        .join('\n');

/**
 * Source code of each story: the `render` function when there is one, the whole story object otherwise.
 * Static, like the index: stories are not executed.
 */
export function extractSources(fileName: string, code: string): Record<string, string> {
    const program = parse(fileName, code);
    const { exportsMap } = collectExports(program);
    const sources: Record<string, string> = {};
    for (const [exportName, init] of exportsMap) {
        if (!init) {
            continue;
        }
        const target = unwrap(init);
        const render =
            target?.type === 'ObjectExpression'
                ? target.properties.find(
                      (prop: Node) => prop.type === 'Property' && (prop.key?.name ?? prop.key?.value) === 'render'
                  )?.value
                : undefined;
        const node: Node = render ?? init;
        const lineStart = code.lastIndexOf('\n', node.start) + 1;
        const indent = code.slice(lineStart).match(/^ */)?.[0].length ?? 0;
        sources[exportName] = dedent(code.slice(node.start, node.end), indent);
    }
    return sources;
}

/** `/packages/foo/src/foo.stories.tsx`: the path of a file from the Vite root, as the browser imports it. */
export const toImportPath = (root: string, file: string): string => `/${relative(root, file).replaceAll('\\', '/')}`;

/**
 * The static index of the stories found by the globs: one entry per story, without running the modules, and the import
 * paths of the stories modules.
 */
export function buildStoriesIndex(root: string, stories: string[]): { entries: IndexEntry[]; importPaths: string[] } {
    const files = globSync(stories, { cwd: root, absolute: true }).sort();
    const entries: IndexEntry[] = [];
    const importPaths: string[] = [];
    for (const file of files) {
        const importPath = toImportPath(root, file);
        let parsed: ParsedCsf | undefined;
        try {
            parsed = parseCsf(file, readFileSync(file, 'utf8'));
        } catch (err) {
            console.warn(`[csf] ${(err as Error).message}`);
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
