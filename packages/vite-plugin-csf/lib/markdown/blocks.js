import { project } from 'virtual:csf/project';
import { keys, load } from 'virtual:custom-elements';
import { composeFactoryStory, composeStories, composeStory, metaOf } from '../compose.js';
import { isStory } from '../kind.js';
import { buildReferenceIndex } from '../reference.js';
import { referenceMarkdown } from './reference.js';
import { renderToString } from './render.js';
import { codeBlock } from './utils.js';

/**
 * @import { ComponentAnnotations, ComposedStory, StoryAnnotations, StoryContext } from '../types.js'
 * @import { ElementReference } from '../reference.js'
 * @import { FC, ReactNode } from 'react'
 */

/**
 * The markdown blocks of the pages: React components that return markdown.
 */

/**
 * The API of the elements loaded for the pages (`loadArgTypes`), from the elements of `@chialab/vite-plugin-cem` (none
 * without it).
 * @type {Map<string, ElementReference | undefined>}
 */
const reference = new Map();

/**
 * Load the API of the given elements, before a page that shows it renders: the markdown is rendered synchronously, and
 * the elements are analyzed only when they are loaded. The pages load the elements of their `<ArgTypes of>`; a block of
 * a project that writes the API of other elements loads them too.
 * @param {string[]} [tags] The tags of the elements; all of them when not given.
 * @returns {Promise<void>}
 */
export async function loadArgTypes(tags = keys) {
    await Promise.all(
        tags
            .filter((tag) => !reference.has(tag) && keys.includes(tag))
            .map(async (tag) => {
                const manifest = await load(tag);
                reference.set(tag, manifest ? buildReferenceIndex(manifest)[tag] : undefined);
            })
    );
}

/**
 * @typedef {Object} MetaProps
 * @property {string} [title]
 * @property {string} [id]
 * @property {string} [description]
 * @property {string} [component]
 * @property {string[] | string} [tags]
 * @property {Record<string, unknown>} [of] The stories module of the page.
 */

/**
 * A story given to `<Canvas of>`.
 * @typedef {Object} CanvasStory
 * @property {(args: object, context: StoryContext) => unknown} [render] Without it, the one of the meta or of the adapter
 * of the project.
 * @property {object} [args]
 * @property {string} [name]
 * A story of CSF 4 (`meta.story()`) is given as it is: its annotations are in its `input`.
 */

/**
 * @typedef {Object} CanvasProps
 * @property {CanvasStory} [of]
 */

/**
 * A story of a `<Canvas>`: what the markdown blocks write of it.
 * @typedef {Object} StoryInfo
 * @property {string} [id] The id of the story, as in the index of the stories, when its module was given to
 * `<Meta of>` or the page imports it (`import * as Stories from './button.stories'`).
 * @property {string} [name]
 * @property {string} source The source of the story, as the adapter of the project writes it.
 */

/**
 * The stories of the modules given to `<Meta of>` or imported by the pages, composed with their meta as in the index of the stories (by
 * `includeStories` and `excludeStories`, named after their export when they have no `name`): a `<Canvas>` gets the
 * story alone. The id is the one of the index, which has the stories of the metas with a title only.
 * @type {WeakMap<object, { composed: ComposedStory; id?: string }>}
 */
const composedStories = new WeakMap();

/**
 * Compose the stories of a module, for the `<Canvas>` that show them. The pages register the stories modules they import.
 * @param {Record<string, unknown>} module
 */
export function registerStories(module) {
    const meta = metaOf(module);
    for (const [exportName, composed] of Object.entries(composeStories(module, project))) {
        const story = module[exportName];
        if (story && typeof story === 'object') {
            composedStories.set(story, { composed, id: (meta?.id ?? meta?.title) ? composed.id : undefined });
        }
    }
}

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
    /** @type {MetaProps | undefined} */
    let meta;
    if (props.of) {
        meta = metaOf(props.of);
        registerStories(props.of);
    }
    const data = meta ?? props;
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
    const known = composedStories.get(story);
    const id = known?.id;
    // A story of CSF 4 has its annotations in `input`, and the adapter of its preview.
    const factory = isStory(story) ? story : undefined;
    const name = known ? known.composed.name : (factory?.input ?? story).name;
    if (!(factory ? factory.meta.preview.input : project).adapter) {
        // Without the project annotations, no source.
        return { id, name, source: '' };
    }
    // Composed like the page of a story composes it: the context of the render has the parameters, the args, the argTypes,
    // the tags of the story, and the decorators apply.
    const composed =
        known?.composed ??
        (factory
            ? composeFactoryStory('', factory)
            : composeStory('', /** @type {StoryAnnotations} */ (story), {}, project));
    const rendered = composed.render({ viewMode: 'docs' });
    // Not mounted: what the decorators registered is released now.
    rendered.cleanup().catch(console.error);
    // The source as the adapter of the project writes it, like the source panel of the page of a story.
    const source = (rendered.source ?? '')
        // The paths of the modules: only their names.
        .replace(/file:\/\/\/?(?:[^/"']+\/)+/g, '')
        .split('\n')
        .filter((line) => line.trim())
        .join('\n')
        .trim();
    return { id, name, source };
}

/**
 * A story as a block of code, after a `####` heading with its name, like the tabs of a code group.
 * @type {FC<CanvasProps>}
 */
export const Canvas = (props) => {
    if (!props.of) {
        return null;
    }
    const { name, source } = storyOf(props.of);
    return `\n${name ? `#### ${name}\n\n` : ''}${codeBlock(source, 'tsx')}\n`;
};

/**
 * The API of an element as markdown, with the sections of `buildReferenceIndex`.
 * @type {FC<{ of: string }>}
 */
export const ArgTypes = ({ of }) => {
    const component = of ? reference.get(of) : undefined;
    if (!component) {
        return null;
    }
    return referenceMarkdown(component);
};

/**
 * A VitePress code group: in markdown every tab is a `####` heading followed by its code.
 * @type {FC<{ items: string }>}
 */
export const CodeGroup = ({ items }) => {
    const list = /** @type {{ label: string; lang: string; code: string }[]} */ (JSON.parse(items));
    return `\n${list.map(({ label, lang, code }) => `#### ${label}\n\n${codeBlock(code, lang)}`).join('\n\n')}\n`;
};

/**
 * A GitHub-flavored alert: kept as is, `> [!NOTE]`.
 * @type {FC<{ type: string; children?: ReactNode }>}
 */
export const Alert = ({ type, children }) => {
    const body = renderToString(children).trim().replace(/\n/g, '\n> ');
    return `\n> [!${type.toUpperCase()}]\n> ${body}\n`;
};

/** The GitHub-flavored alert of each custom container of VitePress. */
const CONTAINER_ALERTS = /** @type {Record<string, string>} */ ({
    info: 'NOTE',
    tip: 'TIP',
    warning: 'WARNING',
    danger: 'CAUTION',
});

/**
 * A custom container of VitePress (`::: tip Title`): in markdown a GitHub-flavored alert with its title in bold, or a
 * `<details>` element for `::: details`.
 * @type {FC<{ type: string; title?: string; children?: ReactNode }>}
 */
export const Container = ({ type, title, children }) => {
    const body = renderToString(children).trim();
    if (type === 'details') {
        return `\n<details>\n<summary>${title || 'Details'}</summary>\n\n${body}\n\n</details>\n`;
    }
    const content = (title ? `**${title}**\n\n${body}` : body)
        .split('\n')
        .map((line) => (line ? `> ${line}` : '>'))
        .join('\n');
    return `\n> [!${CONTAINER_ALERTS[type] ?? 'NOTE'}]\n${content}\n`;
};

/**
 * Link to another page: in text, its label.
 * @type {FC<{ children?: ReactNode }>}
 */
export const LinkTo = ({ children }) => children;
