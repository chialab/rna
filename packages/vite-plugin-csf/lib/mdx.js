import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { globSync } from 'tinyglobby';
import { toId } from './ids.js';
import { parseCsf, toImportPath } from './indexer.js';

/**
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
 * Read the `<Meta>` block and the namespace imports of an MDX page, without compiling it: `<Meta of={Stories} />` or
 * `<Meta title="Home" />`, on one or more lines.
 * @param {string} code
 * @returns {ParsedMdx}
 */
export function parseMdx(code) {
    // Code fences can contain JSX or imports: they are not part of the page. A fence ends at a fence of the same
    // character, at least as long (a fence of four backticks can show one of three), or at the end of the page.
    const source = code.replace(/^ {0,3}(([`~])\2{2,})[\s\S]*?(?:^ {0,3}\1\2*[ \t]*$|(?![\s\S]))/gm, '');
    /** @type {Record<string, string>} */
    const namespaces = {};
    for (const match of source.matchAll(/^import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/gm)) {
        namespaces[/** @type {string} */ (match[1])] = /** @type {string} */ (match[2]);
    }

    // A `>` in the value of an attribute (`title="A > B"`) does not end the tag.
    const attributes = source.match(/<Meta\b((?:[^>"'{]|"[^"]*"|'[^']*'|\{[^}]*\})*)>/)?.[1] ?? '';
    const of = attributes.match(/\bof=\{\s*(\w+)\s*\}/)?.[1];
    const title = attributes.match(/\btitle=(?:"([^"]*)"|'([^']*)')/);
    const tags = attributes.match(/\btags=\{\s*\[([^\]]*)\]\s*\}/)?.[1];
    return {
        title: title?.[1] ?? title?.[2],
        of: of ? namespaces[of] : undefined,
        namespaces,
        tags: tags ? [...tags.matchAll(/['"]([^'"]+)['"]/g)].map((item) => /** @type {string} */ (item[1])) : [],
    };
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
 * (`<Canvas of={Stories.Primary} />`). A page without a title is left out, with a warning.
 * @param {string} root
 * @param {string[]} docs
 * @returns {IndexEntry[]}
 */
export function buildDocsIndex(root, docs) {
    /** @type {IndexEntry[]} */
    const entries = [];
    for (const file of globSync(docs, { cwd: root, absolute: true }).sort()) {
        const importPath = toImportPath(root, file);
        const parsed = parseMdx(readFileSync(file, 'utf8'));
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
