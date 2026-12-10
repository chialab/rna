import { toMarkdown } from 'mdast-util-to-markdown';

/**
 * Characters of a JSON string that are not safe in the code of a module: `<` and `>` (a `</script>` when the code ends up
 * in a page) and the separators of lines and paragraphs.
 */
const UNSAFE_CHARS = /[<>\u2028\u2029]/g;

/**
 * A value as a literal of the code of a module: `JSON.stringify`, with the unsafe characters escaped.
 * @param {unknown} value
 * @returns {string}
 */
export function literal(value) {
    return (JSON.stringify(value) ?? 'undefined').replace(
        UNSAFE_CHARS,
        (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
    );
}

/**
 * A text matched as it is in a regular expression.
 * @param {string} text
 * @returns {string}
 */
export const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * A text as inline code, with as many backticks around it as needed. The new lines (spaces in inline code) are replaced
 * by spaces, so they do not break the line of a list item.
 * @param {string} text
 * @returns {string}
 */
export function inlineCode(text) {
    return toMarkdown({ type: 'inlineCode', value: text.replace(/\r?\n/g, ' ') }).slice(0, -1);
}

/**
 * A code block: its fence is longer than the backtick fences in the code.
 * @param {string} code
 * @param {string} [info] The info string: the language, and what follows it.
 * @returns {string}
 */
export function codeBlock(code, info = '') {
    const [, lang, meta] = /^(\S*)\s*(.*)$/s.exec(info) ?? [];
    const block = toMarkdown({ type: 'code', lang: lang || null, meta: meta || null, value: code }).slice(0, -1);
    if (code) {
        return block;
    }
    // An empty code has no line in the block of `toMarkdown`: an empty line goes between the opening and closing fences.
    const end = block.indexOf('\n');
    return `${block.slice(0, end)}\n\n${block.slice(end + 1)}`;
}
