import { h } from 'vue';

/**
 * @import { VNodeChild } from 'vue'
 */

/** Code, strong, emphasis and links, the first that opens: what is in the code is not markdown. */
const INLINE =
    /(?<fence>`+)(?<code>.+?)(?<!`)\k<fence>(?!`)|\*\*(?<strong>(?=\S).+?)(?<=\S)\*\*|(?<![*\w])\*(?<em>(?=[^\s*]).+?)(?<=[^\s*])\*(?![*\w])|(?<![\w_])_(?<underscored>(?=[^\s_]).+?)(?<=[^\s_])_(?![\w_])|\[(?<text>[^\]]+)\]\((?<href>[^\s()]+)\)/s;

/** The links of a page: relative, or to another site. */
const SAFE_LINK = /^(?:https?:|mailto:|(?![a-z][a-z\d+.-]*:))/i;

/**
 * Render the inline markdown of a description of the API, written in the comments of the code. The markup is limited to
 * code, strong, emphasis and links: everything else is text, HTML included.
 * @param {string} markdown
 * @returns {VNodeChild[]}
 */
export function renderInlineMarkdown(markdown) {
    /** @type {VNodeChild[]} */
    const nodes = [];
    let rest = markdown;
    while (rest) {
        const match = INLINE.exec(rest);
        if (!match?.groups) {
            nodes.push(rest);
            break;
        }
        if (match.index) {
            nodes.push(rest.slice(0, match.index));
        }
        const { code, strong, em, underscored, text, href } = match.groups;
        if (code !== undefined) {
            nodes.push(h('code', code.replace(/^ (.*\S.*) $/s, '$1')));
        } else if (strong !== undefined) {
            nodes.push(h('strong', renderInlineMarkdown(strong)));
        } else if (text !== undefined) {
            nodes.push(SAFE_LINK.test(href) ? h('a', { href }, renderInlineMarkdown(text)) : match[0]);
        } else {
            nodes.push(h('em', renderInlineMarkdown(em ?? underscored)));
        }
        rest = rest.slice(match.index + match[0].length);
    }
    return nodes;
}
