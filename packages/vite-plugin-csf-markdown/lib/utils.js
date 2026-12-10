/**
 * A text matched as it is in a regular expression.
 * @param {string} text
 * @returns {string}
 */
export const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * The longest run of backticks in a text.
 * @param {string} text
 * @returns {number}
 */
const longestBackticks = (text) => Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));

/**
 * A text as inline code: the backticks around it are more than the ones in it, and the new lines (spaces in inline
 * code) do not break the line of a list item.
 * @param {string} text
 * @returns {string}
 */
export function inlineCode(text) {
    const value = text.replace(/\r?\n/g, ' ');
    const ticks = '`'.repeat(longestBackticks(value) + 1);
    // A space keeps a backtick at the start or at the end apart from the ones around, and keeps the spaces around the
    // text: one is removed on each side when rendered.
    const pad = /^`|`$|^ .*[^ ].* $/.test(value) ? ' ' : '';
    return `${ticks}${pad}${value}${pad}${ticks}`;
}

/**
 * A code block: its fence is longer than the backtick fences in the code.
 * @param {string} code
 * @param {string} [info] The info string: the language, and what follows it.
 * @returns {string}
 */
export function codeBlock(code, info = '') {
    const fence = '`'.repeat(Math.max(3, longestBackticks(code) + 1));
    return `${fence}${info}\n${code}\n${fence}`;
}
