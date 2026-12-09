/**
 * Minimal CSF contract supported by the workbench.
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
