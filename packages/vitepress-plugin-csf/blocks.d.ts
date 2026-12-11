/**
 * The blocks of the MDX pages and the types of the stories, `@chialab/vitepress-plugin-csf/blocks`: a project imports
 * both from here. The site renders the blocks of the pages with its own components (the `blocks` option); in a module
 * of the stories only the types are used. `Meta` and `ArgTypes` are both a type of the stories and a block.
 */
import type { Args, ArgTypes as CsfArgTypes, Meta as CsfMeta } from '@chialab/vite-plugin-csf';

export type {
    Args,
    Decorator,
    Parameters,
    PlayContext,
    Preview,
    PreviewMeta,
    PreviewStory,
    StoryContext,
    StoryFn,
    StoryObj,
} from '@chialab/vite-plugin-csf';
export { definePreview } from '@chialab/vite-plugin-csf';

/** The default export of a stories module. */
export type Meta<TArgs extends object = Args> = CsfMeta<TArgs>;
/** The controls of the args of a story. */
export type ArgTypes = CsfArgTypes;

/** `<Meta of={Stories} />` or `<Meta title="Guide/Install" />`: the stories or the title of the page. */
// biome-ignore lint/suspicious/noRedeclare: both a type of the stories and a block of the pages.
export declare function Meta(props: { of?: object; title?: string }): unknown;
/** `<Canvas of={Stories.Primary} />`: a story of the page. */
export declare function Canvas(props: { of?: object }): unknown;
/** `<ArgTypes of="my-button" />`: the API of an element. */
// biome-ignore lint/suspicious/noRedeclare: both a type of the stories and a block of the pages.
export declare function ArgTypes(props: { of?: string }): unknown;
/** `<LinkTo kind="Forms/Button" story="Primary">…</LinkTo>`: a link to a docs page or to a story. */
export declare function LinkTo(props: { kind?: string; story?: string; children?: unknown }): unknown;
/** `<DesignToken name="--color-primary" type="background" />`: a design token. */
export declare function DesignToken(props: { name: string; type?: string; value?: string }): unknown;
/** `<TokenGrid>…</TokenGrid>`: the design tokens of a group, in a grid or in a list. */
export declare function TokenGrid(props: { list?: boolean; children?: unknown }): unknown;
/** A code group of the page. */
export declare function CodeGroup(props: { items: string }): unknown;
/** An alert of the page: a note, a tip, a warning. */
export declare function Alert(props: { type?: string; children?: unknown }): unknown;
