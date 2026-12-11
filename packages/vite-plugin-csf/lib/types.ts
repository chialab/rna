/**
 * The types of the package. They are written in TypeScript because the projects extend them (`StoryExtensions`), and
 * this module is the entry of the types of `@chialab/vite-plugin-csf`: it also exports everything of `index.js`.
 */

import type { FACTORY_KIND } from './factories.js';

export * from './index.js';

/**
 * Minimal CSF contract supported by the plugin.
 * Anything outside of this contract is ignored on purpose: keep it small and documented.
 */
export type Args = Record<string, unknown>;
export type ArgTypes = Record<string, Record<string, unknown>>;
export type Parameters = Record<string, unknown>;
export type Globals = Record<string, unknown>;

export interface StoryContext<TRendered = unknown> {
    id: string;
    title: string;
    name: string;
    component?: string;
    tags: string[];
    args: Args;
    argTypes: ArgTypes;
    parameters: Parameters;
    globals: Globals;
    canvasElement?: HTMLElement;
    viewMode: 'story' | 'docs';
    onUnmount?: (callback: () => void | Promise<void>) => void;
    /** Brand to keep `TRendered` in the type. */
    readonly __rendered?: TRendered;
}

export type StoryFn<TRendered = unknown> = (context?: Partial<StoryContext<TRendered>>) => TRendered;
export type Decorator<TRendered = unknown> = (
    storyFn: StoryFn<TRendered>,
    context: StoryContext<TRendered>
) => TRendered;
export type RenderFn<TRendered = unknown> = (args: Args, context: StoryContext<TRendered>) => TRendered;

export interface Annotations<TRendered = unknown> {
    args?: Args;
    argTypes?: ArgTypes;
    parameters?: Parameters;
    decorators?: Decorator<TRendered>[];
    render?: RenderFn<TRendered>;
    tags?: string[];
}

export interface ComponentAnnotations<TRendered = unknown> extends Annotations<TRendered> {
    title?: string;
    id?: string;
    component?: string;
    /** The named exports that are stories: their names, or a pattern of them. */
    includeStories?: string[] | RegExp;
    /** The named exports that are not stories (helpers, data): their names, or a pattern of them. */
    excludeStories?: string[] | RegExp;
}

export interface StoryAnnotations<TRendered = unknown> extends Annotations<TRendered> {
    name?: string;
    play?: (context: StoryContext<TRendered>) => Promise<void> | void;
}

/** What the adapter has to provide to turn the story function result into DOM. */
export interface Adapter<TRendered = unknown> {
    /** Default render function, used when no `render` is defined at any level. */
    render?: RenderFn<TRendered>;
    /** Mount the result of the story function in the canvas. Return a cleanup function. */
    // biome-ignore lint/suspicious/noConfusingVoidType: an adapter that needs no cleanup returns nothing.
    mount(result: TRendered, canvasElement: HTMLElement, context: StoryContext<TRendered>): void | (() => void);
    /**
     * Render the result of the story function with other args in the canvas where it is mounted, in place (the elements
     * of the story are kept). Without it, the story is unmounted and mounted again.
     */
    update?(result: TRendered, canvasElement: HTMLElement, context: StoryContext<TRendered>): void;
    /** Markup that documents what the story rendered, with the args it rendered with. */
    toSource?(result: TRendered, context: StoryContext<TRendered>): string;
}

export interface ProjectAnnotations<TRendered = unknown> extends Annotations<TRendered> {
    adapter: Adapter<TRendered>;
    /** Derive argTypes from the component (e.g. from the Custom Elements Manifest). Lowest precedence. */
    inferArgTypes?: (info: { component?: string }) => ArgTypes | undefined;
}

/** Entry in the static index produced by the Vite plugin. */
export interface IndexEntry {
    id: string;
    type: 'story' | 'docs';
    title: string;
    name: string;
    importPath: string;
    exportName?: string;
    tags: string[];
    /** Docs entries: import paths of the stories modules the page refers to (`import * as Stories from ...`). */
    related?: string[];
}

/** A global: a toolbar-like setting applied to every story and passed to it in `context.globals`. */
export interface GlobalType {
    id: string;
    label: string;
    options: { value: string; label: string }[];
    /** Value of the first load, and of the stories rendered by tests and visual regression. */
    default: string;
}

/**
 * The types of the stories: what the `*.stories.tsx` files import.
 *
 * ```ts
 * import type { Meta, StoryObj } from '@chialab/vite-plugin-csf';
 *
 * const meta: Meta = { title: 'Interaction/Button', component: 'dna-button', tags: ['stable'] };
 * export default meta;
 * export const Primary: StoryObj<Props<Button>> = { args: { variant: 'primary' } };
 * ```
 */

/**
 * More fields of a story, read by the tools of a project (a visual regression plugin, for example). Add them with a
 * declaration of the project:
 *
 * ```ts
 * declare module '@chialab/vite-plugin-csf' {
 *     interface StoryExtensions {
 *         visualRegression?: VisualRegressionParams;
 *     }
 * }
 * ```
 */
// biome-ignore lint/suspicious/noEmptyInterface: it is extended by the projects.
export interface StoryExtensions {}

/**
 * More fields of the meta, read by the tools of a project (the visual regression tests, for example). Add them with a
 * declaration of the project, as for {@link StoryExtensions}.
 */
// biome-ignore lint/suspicious/noEmptyInterface: it is extended by the projects.
export interface MetaExtensions {}

/** The default export of a stories module. */
export type Meta<TArgs extends object = Args> = Omit<ComponentAnnotations, 'args'> &
    MetaExtensions & {
        /** Default args of every story of the module. */
        args?: Partial<TArgs>;
    };

/** The context of the functions of a story: the canvas is always there when a story runs. */
export type PlayContext = StoryContext & { canvasElement: HTMLElement };

/** A story. */
export type StoryObj<TArgs extends object = Args> = Omit<StoryAnnotations, 'args' | 'render' | 'play'> &
    StoryExtensions & {
        args?: Partial<TArgs>;
        /** What the story renders: JSX, a DOM node or a markup string. */
        render?: (args: TArgs, context: PlayContext) => unknown;
        /** Interactions that run once the story is rendered. */
        play?: (context: PlayContext) => Promise<void> | void;
    };

/** The `render` of a story written as a function: `meta.story(({ label }) => ...)` is `meta.story({ render })`. */
export type PreviewRenderFn<TArgs extends object = Args> = (args: TArgs, context: PlayContext) => unknown;

/**
 * The args of the element of a tag, when the project declares it in `HTMLElementTagNameMap`: `preview.meta({ component:
 * 'dna-button' })` has the properties of the element as args.
 */
export type ComponentArgs<TTag extends keyof HTMLElementTagNameMap> = Partial<HTMLElementTagNameMap[TTag]>;

/**
 * The preview of a project, created by `definePreview`: its annotations, and the `meta` of the stories (CSF 4).
 *
 * ```ts
 * import { definePreview } from '@chialab/vite-plugin-csf';
 *
 * export default definePreview({ adapter, decorators: [withFetchMock] });
 * ```
 */
export interface Preview<TRendered = unknown> {
    readonly [FACTORY_KIND]: 'preview';
    /** The annotations the stories of this preview are composed with. */
    readonly input: ProjectAnnotations<TRendered>;
    /** The meta of a stories module, whose args are the properties of its `component` when it is a known tag. */
    meta<TTag extends keyof HTMLElementTagNameMap>(
        input: Meta<ComponentArgs<TTag>> & { component: TTag }
    ): PreviewMeta<ComponentArgs<TTag>, TRendered>;
    /** The meta of a stories module, with the type of the args of its stories. */
    meta<TArgs extends object = Args>(input: Meta<TArgs>): PreviewMeta<TArgs, TRendered>;
}

/**
 * The meta of a stories module, created by `preview.meta()`: the module has no default export, its stories are the ones
 * created from it.
 *
 * ```ts
 * const meta = preview.meta({ title: 'Interaction/Button', component: 'dna-button' });
 * export const Primary = meta.story({ args: { variant: 'primary' } });
 * ```
 */
export interface PreviewMeta<TArgs extends object = Args, TRendered = unknown> {
    readonly [FACTORY_KIND]: 'meta';
    /** The annotations of the meta. */
    readonly input: Meta<TArgs>;
    /** The preview the meta was created from. */
    readonly preview: Preview<TRendered>;
    /** A story of the module: its annotations, or its `render`. Export it with a name. */
    story(input?: StoryObj<TArgs> | PreviewRenderFn<TArgs>): PreviewStory<TArgs, TRendered>;
}

/** A story of a meta created by `meta.story()`, or by `story.extend()`. */
export interface PreviewStory<TArgs extends object = Args, TRendered = unknown> {
    readonly [FACTORY_KIND]: 'story';
    /** The annotations of the story: the ones it was created with, combined with the ones of the story it extends. */
    readonly input: StoryObj<TArgs>;
    /** The meta of the module the story belongs to. */
    readonly meta: PreviewMeta<TArgs, TRendered>;
    /**
     * A story of the same meta that starts from this one: its `args`, `argTypes` and `parameters` are merged with the
     * given ones, the `decorators` and the `tags` are concatenated, the other annotations are replaced. The `name` is not
     * inherited.
     */
    extend(input?: StoryObj<TArgs> | PreviewRenderFn<TArgs>): PreviewStory<TArgs, TRendered>;
}
