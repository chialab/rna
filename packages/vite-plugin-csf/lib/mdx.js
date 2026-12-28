import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { mdxFromMarkdown } from 'mdast-util-mdx';
import { parse, preprocess } from 'micromark';
import { mdxjs } from 'micromark-extension-mdxjs';
import { parseEntities } from 'parse-entities';
import { globSync } from 'tinyglobby';
import { toId } from './ids.js';
import { parseCsf, readStoriesModule, staticValue, storyEntries, toImportPath } from './indexer.js';

const STORIES_FILE = /\.stories\.[cm]?[jt]sx?$/;

/**
 * @import { Nodes } from 'mdast'
 * @import { MdxJsxAttribute, MdxJsxExpressionAttribute, MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx'
 * @import { Construct, Event, State, TokenizeContext } from 'micromark-util-types'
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
 * The first `<Meta>` element of the page.
 * @param {Nodes} node
 * @returns {MdxJsxFlowElement | MdxJsxTextElement | undefined}
 */
export function findMeta(node) {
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
 * The namespace imports of an ESM block of a page, by their local name.
 * @param {EstreeNode} estree
 * @param {Record<string, string>} namespaces
 */
function addNamespaces(estree, namespaces) {
    for (const statement of estree?.body ?? []) {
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

/** The construct of the JSX tags of the flow of MDX (`<Meta />` on its own line), with its options of `mdxjs`. */
const JSX_FLOW = /** @type {Construct} */ (
    [mdxjs().flow?.[60] ?? []].flat().find((construct) => construct.name === 'mdxJsxFlowTag')
);

/** The lexer found the `<Meta />` of the page: the events of the flow up to it, and their context. */
class MetaFound {
    /**
     * @param {TokenizeContext} context
     * @param {number} tag The index of the event that enters the tag of `<Meta />`.
     */
    constructor(context, tag) {
        this.context = context;
        this.tag = tag;
    }
}

/**
 * The index of the event that enters the tag of a self-closing `<Meta />`, among the events from `start`.
 * @param {Event[]} events
 * @param {number} start
 * @param {TokenizeContext} context
 * @returns {number | undefined}
 */
function selfClosingMeta(events, start, context) {
    /** @type {number | undefined} */
    let tag;
    let name = '';
    let other = false;
    let selfClosing = false;
    for (let index = start; index < events.length; index++) {
        const [kind, token] = events[index];
        // The tokens of the extensions of MDX, that the types of micromark do not have.
        const type = /** @type {string} */ (token.type);
        if (kind === 'enter' && type === 'mdxJsxFlowTag') {
            tag = index;
            name = '';
            other = false;
            selfClosing = false;
        } else if (kind === 'exit' && type === 'mdxJsxFlowTagNamePrimary') {
            name = context.sliceSerialize(token);
        } else if (
            kind === 'exit' &&
            (type === 'mdxJsxFlowTagNameMember' ||
                type === 'mdxJsxFlowTagNameLocal' ||
                type === 'mdxJsxFlowTagClosingMarker')
        ) {
            // `<Meta.Part />`, `<x:Meta />`, `</Meta>`.
            other = true;
        } else if (kind === 'exit' && type === 'mdxJsxFlowTagSelfClosingMarker') {
            selfClosing = true;
        } else if (kind === 'exit' && type === 'mdxJsxFlowTag' && name === 'Meta' && !other && selfClosing) {
            return tag;
        }
    }
    return undefined;
}

/**
 * The lexer of the index: the JSX tags of the flow, that stops the lexer once it read a `<Meta />` (`MetaFound`).
 * Only when it really tokenizes the page: not to check whether a tag interrupts a paragraph.
 * @type {Construct}
 */
const STOP_AT_META = {
    name: 'csfMeta',
    concrete: true,
    add: 'before',
    tokenize(effects, ok, nok) {
        const self = this;
        const start = self.events.length;
        return effects.attempt(JSX_FLOW, after, nok);

        /** @type {State} */
        function after(code) {
            const tag = self.interrupt ? undefined : selfClosingMeta(self.events, start, self);
            if (tag !== undefined) {
                throw new MetaFound(self, tag);
            }
            return ok(code);
        }
    },
};

/**
 * The `<Meta />` and the imports of a page from the tokens of the lexer up to it, without the tree of the page. The
 * imports after it are not read: the compiler of the pages rejects a namespace import after `<Meta>`
 * (`assertImportsBeforeMeta`). `undefined` when text comes before it: it may have a `<Meta>` in it, which is the first
 * one of the page (the text is tokenized later, with the tree).
 * @param {MetaFound} found
 * @returns {ParsedMdx | undefined}
 */
function parseMetaTokens({ context, tag }) {
    const { events } = context;
    /** @type {Record<string, string>} */
    const namespaces = {};
    for (let index = 0; index < tag; index++) {
        const [kind, token] = events[index];
        // The tokens of the extensions of MDX, that the types of micromark do not have.
        const type = /** @type {string} */ (token.type);
        if (token.contentType === 'content' || token.contentType === 'text') {
            return undefined;
        }
        if (kind === 'exit' && type === 'mdxjsEsm') {
            addNamespaces(/** @type {EstreeNode} */ (token).estree, namespaces);
        }
    }
    /** @type {(MdxJsxAttribute | MdxJsxExpressionAttribute)[]} */
    const attributes = [];
    /** @type {MdxJsxAttribute | undefined} */
    let attribute;
    /**
     * The value of a literal attribute, while the lexer is in it.
     * @type {string | undefined}
     */
    let literal;
    for (let index = tag; index < events.length; index++) {
        const [kind, token] = events[index];
        // The tokens of the extensions of MDX, that the types of micromark do not have.
        const type = /** @type {string} */ (token.type);
        if (kind === 'exit' && type === 'mdxJsxFlowTag') {
            break;
        }
        if (kind === 'enter' && type === 'mdxJsxFlowTagAttribute') {
            attribute = { type: 'mdxJsxAttribute', name: '', value: null };
            attributes.push(attribute);
        } else if (kind === 'enter' && type === 'mdxJsxFlowTagExpressionAttribute') {
            attribute = undefined;
            attributes.push({ type: 'mdxJsxExpressionAttribute', value: '' });
        } else if (kind === 'enter' && type === 'mdxJsxFlowTagAttributeValueLiteral') {
            literal = '';
        } else if (!attribute || kind !== 'exit') {
            // The rest is read when it exits.
        } else if (
            literal !== undefined &&
            (type === 'mdxJsxFlowTagAttributeValueLiteralValue' || type === 'lineEnding')
        ) {
            // Its text and its line endings, without the indentation of its lines, like the tree of the page.
            literal += context.sliceSerialize(token);
        } else if (type === 'mdxJsxFlowTagAttributeNamePrimary') {
            attribute.name = context.sliceSerialize(token);
        } else if (type === 'mdxJsxFlowTagAttributeNameLocal') {
            attribute.name += `:${context.sliceSerialize(token)}`;
        } else if (type === 'mdxJsxFlowTagAttributeValueLiteral') {
            // With the character references decoded, like the tree of the page.
            attribute.value = parseEntities(literal ?? '', { nonTerminated: false });
            literal = undefined;
        } else if (type === 'mdxJsxFlowTagAttributeValueExpression') {
            attribute.value = {
                type: 'mdxJsxAttributeValueExpression',
                value: '',
                data: { estree: /** @type {EstreeNode} */ (token).estree },
            };
        }
    }
    return metaOf(attributes, namespaces);
}

/**
 * Read the `<Meta>` element and the namespace imports of an MDX page, without compiling it: `<Meta of={Stories} />` or
 * `<Meta title="Home" />`. The lexer stops at the first `<Meta />` on its own line: the imports after it are not read
 * (the compiler of the pages rejects a namespace import there). Without it, the whole page is read. It throws when the
 * page is not valid MDX up to its `<Meta />`.
 * @param {string} code
 * @returns {ParsedMdx}
 */
export function parseMdx(code) {
    try {
        parse({ extensions: [mdxjs(), { flow: { 60: STOP_AT_META } }] })
            .document()
            .write(preprocess()(code, undefined, true));
    } catch (error) {
        if (!(error instanceof MetaFound)) {
            throw error;
        }
        const parsed = parseMetaTokens(error);
        if (parsed) {
            return parsed;
        }
    }
    return parseMdxTree(code);
}

/**
 * The `<Meta>` and the namespace imports of a page from its whole tree.
 * @param {string} code
 * @returns {ParsedMdx}
 */
export function parseMdxTree(code) {
    const tree = fromMarkdown(code, { extensions: [mdxjs()], mdastExtensions: [mdxFromMarkdown()] });
    /** @type {Record<string, string>} */
    const namespaces = {};
    for (const node of tree.children) {
        if (node.type === 'mdxjsEsm') {
            addNamespaces(/** @type {EstreeNode} */ (node.data?.estree), namespaces);
        }
    }
    return metaOf(findMeta(tree)?.attributes ?? [], namespaces);
}

/**
 * What the index reads of the attributes of `<Meta>`: its title, its tags and the namespace of its `of`.
 * @param {(MdxJsxAttribute | MdxJsxExpressionAttribute)[]} attributes
 * @param {Record<string, string>} namespaces
 * @returns {ParsedMdx}
 */
function metaOf(attributes, namespaces) {
    /** @type {ParsedMdx} */
    const parsed = { namespaces, tags: [] };
    for (const attribute of attributes) {
        if (attribute.type !== 'mdxJsxAttribute') {
            continue;
        }
        const { name, value } = attribute;
        /** @type {EstreeNode} */
        const expression =
            typeof value === 'object'
                ? /** @type {EstreeNode} */ (value?.data?.estree)?.body[0]?.expression
                : undefined;
        const resolved = typeof value === 'string' ? value : staticValue(expression);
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
export function resolveModule(from, specifier) {
    if (!specifier.startsWith('.')) {
        return undefined;
    }
    const base = resolve(dirname(from), specifier);
    return EXTENSIONS.map((extension) => `${base}${extension}`).find(
        (file) => existsSync(file) && /\.[jt]sx?$/.test(file)
    );
}

/**
 * A page of the docs: its entry, and the entries of the stories of its `<Meta of={...} />`.
 * @typedef {Object} DocsPage
 * @property {IndexEntry} entry
 * @property {IndexEntry[]} stories
 */

/**
 * A page of the docs. The title of a page is the one of its `<Meta>`, or the one of the stories module of
 * `<Meta of={...} />`; its tags are the ones of the meta of that module and the ones of its `<Meta>`; the modules it
 * imports as namespaces are its `related` stories (`<Canvas of={Stories.Primary} />`). A page without a title is left
 * out (`undefined`), with a warning; a page that is not valid MDX is an error.
 * @param {string} root
 * @param {string} file
 * @returns {DocsPage | undefined}
 */
function readDocsPage(root, file) {
    const importPath = toImportPath(root, file);
    /** @type {ParsedMdx} */
    let parsed;
    try {
        parsed = parseMdxFile(file);
    } catch (error) {
        throw new Error(`Unable to parse ${importPath}: ${/** @type {Error} */ (error).message}`, { cause: error });
    }
    const related = Object.values(parsed.namespaces)
        .map((specifier) => resolveModule(file, specifier))
        .filter((resolved) => resolved !== undefined)
        .map((resolved) => toImportPath(root, resolved));
    let title = parsed.title;
    let tags = [...parsed.tags];
    /** @type {IndexEntry[]} */
    let stories = [];
    if (parsed.of) {
        const target = resolveModule(file, parsed.of);
        /** @type {ReturnType<typeof parseCsf>} */
        let meta;
        try {
            meta = target ? parseCsf(target, readFileSync(target, 'utf8')) : undefined;
        } catch (error) {
            // A stories module with a syntax error (while it is edited): the page comes back once it is fixed.
            console.warn(`[csf] ${importPath}: ${/** @type {Error} */ (error).message}, skipped.`);
            return undefined;
        }
        title ||= meta?.title;
        // As in Storybook, the page of the stories has the tags of their meta too (`deprecated`, `stable`…).
        tags = [...new Set([...(meta?.tags ?? []), ...parsed.tags])];
        if (target && meta?.title) {
            stories = storyEntries({ ...meta, title: meta.title }, toImportPath(root, target));
        }
    }
    if (!title) {
        console.warn(`[csf] ${importPath}: the page has no title (\`<Meta title="…" />\`), skipped.`);
        return undefined;
    }
    return {
        entry: { id: toId(title, 'Docs'), type: 'docs', title, name: 'Docs', importPath, tags, related },
        stories,
    };
}

/** @type {Map<string, { code: string; parsed: ParsedMdx }>} */
const parsedPages = new Map();

/**
 * The `<Meta>` and the namespace imports of an MDX file. The result is kept for the same code: the index is built again
 * by every plugin that needs it, and parsing the MDX is most of its time.
 * @param {string} file
 * @returns {ParsedMdx}
 */
function parseMdxFile(file) {
    const code = readFileSync(file, 'utf8');
    const cached = parsedPages.get(file);
    if (cached?.code === code) {
        return cached.parsed;
    }
    const parsed = parseMdx(code);
    parsedPages.set(file, { code, parsed });
    return parsed;
}

/**
 * The index of the files found by the globs, in the order of their paths: an MDX page is a docs entry followed by the
 * stories of its `<Meta of={...} />`, a stories module its stories. A story is indexed once, also when more pages show
 * it. The import paths are the ones of the stories modules of the entries.
 * @param {string} root
 * @param {string[]} globs
 * @returns {{ entries: IndexEntry[]; importPaths: string[] }}
 */
export function buildIndex(root, globs) {
    /** @type {Map<string, IndexEntry>} */
    const entries = new Map();
    /** @type {Set<string>} */
    const importPaths = new Set();
    /** @param {IndexEntry[]} items */
    const add = (items) => {
        for (const entry of items) {
            if (!entries.has(entry.id)) {
                entries.set(entry.id, entry);
                if (entry.type === 'story') {
                    importPaths.add(entry.importPath);
                }
            }
        }
    };
    for (const file of globSync(globs, { cwd: root, absolute: true }).sort()) {
        if (file.endsWith('.mdx')) {
            const page = readDocsPage(root, file);
            if (page) {
                add([page.entry, ...page.stories]);
            }
        } else if (STORIES_FILE.test(file)) {
            add(readStoriesModule(root, file)?.entries ?? []);
        }
    }
    return { entries: [...entries.values()], importPaths: [...importPaths] };
}
