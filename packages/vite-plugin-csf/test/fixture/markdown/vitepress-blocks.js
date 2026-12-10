import { storyOf } from '../../../lib/markdown/blocks.js';

/** A live story of the site, then its source. */
export const Canvas = ({ of }) => {
    const { id, name, source } = storyOf(of);
    return `\n<Story of="${id}" />\n\n\`\`\`html [${name}]\n${source}\n\`\`\`\n`;
};

/** The code groups of VitePress, as they are. */
export const CodeGroup = ({ items }) =>
    `\n::: code-group\n\n${JSON.parse(items)
        .map(({ label, lang, code }) => `\`\`\`${lang} [${label}]\n${code}\n\`\`\``)
        .join('\n\n')}\n\n:::\n`;
