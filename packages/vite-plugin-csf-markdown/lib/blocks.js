import { project } from 'virtual:csf/project';
import { keys, load } from 'virtual:custom-elements';
import { storyNameFromExport, toId } from '@chialab/vite-plugin-csf';
import { buildReferenceIndex } from '@chialab/vite-plugin-csf/reference';
import { createElement, renderToString } from './render.js';

/**
 * @import { StoryContext } from '@chialab/vite-plugin-csf'
 * @import { ElementReference, ReferenceItem, ReferenceSection } from '@chialab/vite-plugin-csf/reference'
 * @import { FC, ReactNode } from 'react'
 */

/**
 * The markdown blocks of the pages: React components that return markdown.
 */

/**
 * The API of every element, from the elements of `@chialab/vite-plugin-cem` (none without it): the markdown is
 * rendered synchronously, in Node, where their size is no concern.
 * @type {Record<string, ElementReference | undefined>}
 */
const reference = Object.fromEntries(
    await Promise.all(
        keys.map(async (tag) => {
            const manifest = await load(tag);
            return [tag, manifest ? buildReferenceIndex(manifest)[tag] : undefined];
        })
    )
);

/**
 * @typedef {Object} MetaProps
 * @property {(args: object, context: StoryContext) => unknown} [render]
 * @property {object} [args]
 * @property {string} [title]
 * @property {string} [id]
 * @property {string} [description]
 * @property {string} [component]
 * @property {string[] | string} [tags]
 * @property {{ default: MetaProps } & Record<string, unknown>} [of] The stories module of the page.
 */

/**
 * A story given to `<Canvas of>`.
 * @typedef {Object} CanvasStory
 * @property {(args: object, context: StoryContext) => unknown} [render] Without it, the one of the meta or of the adapter
 * of the project.
 * @property {object} [args]
 * @property {string} [name]
 */

/**
 * @typedef {Object} CanvasProps
 * @property {CanvasStory} [of]
 */

/**
 * A story of a `<Canvas>`: what the markdown blocks write of it.
 * @typedef {Object} StoryInfo
 * @property {string} [id] The id of the story, as in the index of the stories, when its module was given to
 * `<Meta of>`.
 * @property {string} [name]
 * @property {string} source The source of the story, as the adapter of the project writes it.
 */

/**
 * The stories of the modules given to `<Meta of>`, with their export name and their meta: a `<Canvas>` gets the story
 * alone, and a story without a `name` is named after its export, as in the index of the stories.
 * @type {WeakMap<object, { exportName: string; meta?: MetaProps }>}
 */
const storyExports = new WeakMap();

/**
 * A string as a YAML value: as it is when YAML reads it as the same string, quoted otherwise (a `: ` or a ` #` in it,
 * an indicator at the start, a value that YAML reads as a number, a boolean or null). A JSON string is a valid YAML
 * string.
 * @param {string} value
 * @returns {string}
 */
function yamlString(value) {
    const plain =
        /^[^\s\-?:,[\]{}#&*!|>'"%@`][^\n]*$/.test(value) &&
        !/:(\s|$)|\s#|\s$/.test(value) &&
        !/^(?:[-+.]?\d|(?:true|false|yes|no|on|off|y|n|null|~)$|\.(?:inf|nan)$)/i.test(value);
    return plain ? value : JSON.stringify(value);
}

/**
 * The front matter of the page, from the meta of its stories (`<Meta of>`) or from its props.
 * @type {FC<MetaProps>}
 */
export const Meta = (props = {}) => {
    for (const [exportName, story] of Object.entries(props.of ?? {})) {
        if (exportName !== 'default' && story && typeof story === 'object') {
            storyExports.set(story, { exportName, meta: props.of?.default });
        }
    }
    const data = props.of?.default ?? props;
    /** @type {string[]} */
    const metadata = [];
    if (data.title) {
        // The last part of the title is the page, the parts before are its category (nested with `/`).
        const parts = data.title
            .split('/')
            .map((part) => part.trim())
            .filter(Boolean);
        const title = parts.pop();
        if (title) {
            metadata.push(`title: ${yamlString(title)}`);
        }
        if (parts.length) {
            metadata.push(`category: ${yamlString(parts.join('/'))}`);
        }
    }
    if (data.description) {
        metadata.push(`description: ${yamlString(data.description)}`);
    }
    if (data.component) {
        metadata.push(`component: ${yamlString(data.component)}`);
    }
    if (data.tags) {
        metadata.push(`tags: ${yamlString(Array.isArray(data.tags) ? data.tags.join(', ') : data.tags)}`);
    }
    if (!metadata.length) {
        return null;
    }
    return ['---', ...metadata, '---', ''].join('\n');
};

/**
 * The id, the name and the source of a story given to `<Canvas of>`: for the blocks a project writes (`components`).
 * @param {CanvasStory} story
 * @returns {StoryInfo}
 */
export function storyOf(story) {
    const known = storyExports.get(story);
    const name = story.name ?? (known ? storyNameFromExport(known.exportName) : undefined);
    const title = known?.meta?.id ?? known?.meta?.title;
    const id = known && title ? toId(title, storyNameFromExport(known.exportName)) : undefined;
    const meta = known?.meta;
    const args = { ...project.args, ...meta?.args, ...story.args };
    const context = /** @type {StoryContext} */ ({ name: name ?? '', args, component: meta?.component });
    // The render of the story, of its meta, or of the adapter of the project, as when the story is composed.
    const render = story.render ?? meta?.render ?? project.adapter?.render;
    const vnode = render?.(args, context);
    // The source as the adapter of the project writes it, like the source panel of the workbench.
    const source = (project.adapter?.toSource?.(vnode, context) ?? '')
        // The paths of the modules: only their names.
        .replace(/file:\/\/\/?(?:[^/"']+\/)+/g, '')
        .split('\n')
        .filter((line) => line.trim())
        .join('\n')
        .trim();
    return { id, name, source };
}

/**
 * A story as a block of code, labeled with its name.
 * @type {FC<CanvasProps>}
 */
export const Canvas = (props) => {
    if (!props.of) {
        return null;
    }
    const { name, source } = storyOf(props.of);
    return `
\`\`\`tsx${name ? ` [${name}]` : ''}\n${source}\n\`\`\`
`;
};

const METHODS = new Set(['methods', 'static-methods']);

/**
 * `- **name** \`type\` (default: \`x\`, deprecated: why) — description`
 * @param {ReferenceSection} section
 * @param {ReferenceItem} item
 * @returns {string}
 */
function bullet(section, item) {
    const deprecated =
        item.deprecated === true ? 'deprecated' : item.deprecated ? `deprecated: ${item.deprecated}` : '';
    const description = item.description ? ` — ${item.description}` : '';
    if (METHODS.has(section.id)) {
        return `- **${item.name}\`${item.type}\`**${deprecated ? ` (${deprecated})` : ''}${description}`;
    }
    const meta = [item.default !== undefined ? `default: \`${item.default}\`` : '', deprecated]
        .filter(Boolean)
        .join(', ');
    return `- **${item.name}**${item.type ? ` \`${item.type}\`` : ''}${meta ? ` (${meta})` : ''}${description}`;
}

/**
 * The API of an element as markdown, with the sections of `buildReferenceIndex`.
 * @type {FC<{ of: string }>}
 */
export const ArgTypes = ({ of }) => {
    const component = of ? reference[of] : undefined;
    if (!component) {
        return null;
    }

    const tag = component.extend ?? component.tag;
    const isAttr = component.extend ? ` is="${component.tag}"` : '';
    const lines = ['', `### Element: \`<${tag}${isAttr}>\``, ''];
    if (component.description) {
        lines.push('', component.description);
    }
    for (const section of component.sections) {
        lines.push('', `#### ${section.title}`, '', ...section.items.map((item) => bullet(section, item)));
    }
    return `\n${lines.join('\n')}\n`;
};

/**
 * A VitePress code group: in markdown every tab is a `####` heading followed by its code.
 * @type {FC<{ items: string }>}
 */
export const CodeGroup = ({ items }) => {
    const list = /** @type {{ label: string; lang: string; code: string }[]} */ (JSON.parse(items));
    return `\n${list.map(({ label, lang, code }) => `#### ${label}\n\n\`\`\`${lang}\n${code}\n\`\`\``).join('\n\n')}\n`;
};

/**
 * A GitHub-flavored alert: kept as is, `> [!NOTE]`.
 * @type {FC<{ type: string; children?: ReactNode }>}
 */
export const Alert = ({ type, children }) => {
    const body = renderToString(children).trim().replace(/\n/g, '\n> ');
    return `\n> [!${type.toUpperCase()}]\n> ${body}\n`;
};

/**
 * Link to another page: in text, its label.
 * @type {FC<{ children?: ReactNode }>}
 */
export const LinkTo = ({ children }) => children;

/**
 * Design tokens are a visual aid: in text they are their names.
 * @type {FC<{ name: string; value?: string; children?: ReactNode }>}
 */
export const DesignToken = ({ name, value, children }) =>
    createElement('p', null, createElement('code', null, [name, value].filter(Boolean).join(' ')), children);

/**
 * A grid of design tokens: in text, the tokens.
 * @type {FC<{ children?: ReactNode }>}
 */
export const TokenGrid = ({ children }) => children;
