import { mergeParameters } from './compose.js';

/**
 * @import { Args, ArgTypes, Meta, Preview, PreviewMeta, PreviewRenderFn, PreviewStory, ProjectAnnotations, StoryObj } from './types.js'
 */

/**
 * The property that marks the objects of the factories of CSF 4 (the preview, its metas and their stories). A symbol of
 * the global registry, so the objects are recognized also when the package is loaded twice (an optimized dependency of
 * Vite beside the source, a bundle of the markdown beside the one of the site), and a plain object never is one.
 */
export const FACTORY_KIND = Symbol.for('@chialab/vite-plugin-csf/kind');

/**
 * @param {unknown} value
 * @param {'preview' | 'meta' | 'story'} kind
 * @returns {boolean}
 */
const isKind = (value, kind) =>
    typeof value === 'object' &&
    value !== null &&
    /** @type {Record<symbol, unknown>} */ (value)[FACTORY_KIND] === kind;

/**
 * Whether a value is a preview created by {@link definePreview}.
 * @param {unknown} value
 * @returns {value is Preview}
 */
export const isPreview = (value) => isKind(value, 'preview');

/**
 * Whether a value is a meta created by `preview.meta()`.
 * @param {unknown} value
 * @returns {value is PreviewMeta<any>}
 */
export const isMeta = (value) => isKind(value, 'meta');

/**
 * Whether a value is a story created by `meta.story()` or by `story.extend()`.
 * @param {unknown} value
 * @returns {value is PreviewStory<any>}
 */
export const isStory = (value) => isKind(value, 'story');

/**
 * The annotations of a story given to `meta.story()` or `story.extend()`: nothing is an empty story, a function is its
 * `render`.
 * @param {unknown} input
 * @returns {StoryObj<any>}
 */
function storyInput(input) {
    if (input === undefined) {
        return {};
    }
    if (typeof input === 'function') {
        return { render: /** @type {PreviewRenderFn<any>} */ (input) };
    }
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
        throw new TypeError('The annotations of a story must be an object or a render function.');
    }
    return /** @type {StoryObj<any>} */ (input);
}

/**
 * The annotations of a story that extends another one. They combine as the levels of a composition do: the `args` are
 * merged, the `argTypes` and the `parameters` deeply, the `decorators` and the `tags` are concatenated (the ones of the
 * extension are the outer decorators, and a `!tag` removes a tag of the story it extends), and the other fields of the
 * extension (`render`, `play`, the ones of the tools of the project) replace the ones of the story. The `name` is not
 * inherited: the story is named after its own export.
 * @param {StoryObj<any>} base
 * @param {StoryObj<any>} extension
 * @returns {StoryObj<any>}
 */
function extendInput(base, extension) {
    const { name: _name, ...inherited } = base;
    /** @type {StoryObj<any>} */
    const result = { ...inherited, ...extension };
    if (base.args || extension.args) {
        result.args = { ...base.args, ...extension.args };
    }
    if (base.argTypes || extension.argTypes) {
        result.argTypes = /** @type {ArgTypes} */ (mergeParameters(base.argTypes, extension.argTypes));
    }
    if (base.parameters || extension.parameters) {
        result.parameters = mergeParameters(base.parameters, extension.parameters);
    }
    if (base.decorators || extension.decorators) {
        result.decorators = [...(base.decorators ?? []), ...(extension.decorators ?? [])];
    }
    if (base.tags || extension.tags) {
        result.tags = [...(base.tags ?? []), ...(extension.tags ?? [])];
    }
    return result;
}

/**
 * @template {object} TArgs
 * @template TRendered
 * @param {PreviewMeta<TArgs, TRendered>} meta
 * @param {StoryObj<TArgs>} input
 * @returns {PreviewStory<TArgs, TRendered>}
 */
function createStory(meta, input) {
    return {
        [FACTORY_KIND]: 'story',
        input,
        meta,
        extend: (extension) => createStory(meta, extendInput(input, storyInput(extension))),
    };
}

/**
 * Create the preview of a project: its annotations (the adapter of the renderer, the decorators, the tags…), which every
 * story created from it is composed with. A module of stories imports it to create its meta (CSF 4):
 *
 * ```ts
 * // preview.ts
 * export default definePreview({ adapter, decorators: [withFetchMock] });
 *
 * // button.stories.ts
 * import preview from './preview';
 *
 * const meta = preview.meta({ title: 'Interaction/Button', component: 'dna-button' });
 * export const Primary = meta.story({ args: { variant: 'primary' } });
 * ```
 *
 * The objects it creates only hold the annotations they were given and where they come from (`input`, `preview`,
 * `meta`): nothing runs until a story is composed, and the index of the stories reads their modules without running
 * them.
 * @template [TRendered=unknown]
 * @param {ProjectAnnotations<TRendered>} annotations
 * @returns {Preview<TRendered>}
 */
export function definePreview(annotations) {
    if (typeof annotations !== 'object' || annotations === null || Array.isArray(annotations)) {
        throw new TypeError('The annotations of a preview must be an object.');
    }
    /** @type {Preview<TRendered>} */
    const preview = {
        [FACTORY_KIND]: 'preview',
        input: annotations,
        /**
         * @param {Meta<any>} input
         * @returns {PreviewMeta<any, TRendered>}
         */
        meta(input) {
            if (typeof input !== 'object' || input === null || Array.isArray(input)) {
                throw new TypeError('The annotations of a meta must be an object.');
            }
            /** @type {PreviewMeta<any, TRendered>} */
            const meta = {
                [FACTORY_KIND]: 'meta',
                input,
                preview,
                story: (story) => createStory(meta, storyInput(story)),
            };
            return meta;
        },
    };
    return preview;
}
