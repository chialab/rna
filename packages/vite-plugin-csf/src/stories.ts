import type { Args, ComponentAnnotations, StoryAnnotations, StoryContext } from './types.ts';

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

/** The default export of a stories module. */
export type Meta<TArgs extends object = Args> = Omit<ComponentAnnotations, 'args'> & {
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
