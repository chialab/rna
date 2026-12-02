/**
 * @import { Args, DecoratorFunction, ArgsStoryFn, ProjectAnnotations, StoryAnnotations } from 'storybook/internal/types'
 * @import { AddonTypes, InferTypes, Meta, MetaInput, MetaTypes, Preview, PreviewAddonEntry, Story, StoryArgs, TypedMetaArgKeys, WithRenderArgs } from 'storybook/internal/csf'
 * @import { DnaTypes } from './types.js'
 */
import { definePreview as definePreviewBase } from 'storybook/internal/csf';
import * as entryPreview from './entry-preview.js';
import * as entryPreviewDocs from './entry-preview-docs.js';

/**
 * Infers the args of a story from the properties of the custom element (or the HTML tag) registered with the given tag name.
 * Kebab-case attribute names (e.g. `aria-label`) are accepted too.
 * @template {keyof HTMLElementTagNameMap} C
 * @typedef {Partial<HTMLElementTagNameMap[C]> & Record<`${string}-${string}`, unknown>} InferArgsFromComponent
 */

/**
 * @typedef {{ [KeyType in keyof T]: T[KeyType] } & {}} Simplify
 * @template T
 */

/**
 * Story created with `meta.story()`.
 * @template {DnaTypes} T
 * @template {StoryAnnotations<T, T['args']>} TInput
 * @typedef {Story<T, TInput>} DnaStory
 */

/**
 * Meta created with `preview.meta()`. Use its `story()` method to create the stories of a component.
 * @template {DnaTypes} T
 * @template {PropertyKey} [TMetaArgKeys=never]
 * @typedef {Omit<Meta<T, TMetaArgKeys>, 'story' | 'type'> & {
 *   story: {
 *     <TInput extends (() => T['storyResult']) | (StoryAnnotations<T, T['args']> & { render: () => T['storyResult'] })>(
 *         story: TInput
 *     ): DnaStory<T, TInput extends () => T['storyResult'] ? { render: TInput } : TInput>;
 *     <TInput extends Simplify<StoryAnnotations<T, T['args'], StoryArgs<T['args'], TMetaArgKeys>>>>(
 *         story: TInput
 *     ): DnaStory<T, TInput>;
 *     (..._args: Partial<T['args']> extends StoryArgs<T['args'], TMetaArgKeys> ? [] : [never]): DnaStory<T, {}>;
 *   },
 *   type<S>(): DnaMeta<T & S, TypedMetaArgKeys<TMetaArgKeys, S>>
 * }} DnaMeta
 */

/**
 * Preview created with `definePreview()`. Use its `meta()` method to create the meta of a component.
 * @template {AddonTypes} T
 * @typedef {Omit<Preview<DnaTypes & T>, 'meta' | 'type'> & {
 *   type<S>(): DnaPreview<T & S>,
 *   meta: {
 *     <
 *         C extends keyof HTMLElementTagNameMap = never,
 *         Decorators extends DecoratorFunction<DnaTypes & T, any> = DecoratorFunction<DnaTypes & T, any>,
 *         TRenderArgs = unknown,
 *         TMetaArgKeys extends PropertyKey = never,
 *     >(
 *         meta: {
 *             component: C,
 *             render?: ArgsStoryFn<DnaTypes & T, InferArgsFromComponent<C> & TRenderArgs & T['args']>,
 *         } & MetaInput<DnaTypes & T, WithRenderArgs<InferArgsFromComponent<C>, TRenderArgs>, Decorators, TMetaArgKeys>
 *     ): DnaMeta<
 *         MetaTypes<DnaTypes & T, WithRenderArgs<InferArgsFromComponent<C>, TRenderArgs>, Decorators, TMetaArgKeys>,
 *         TMetaArgKeys
 *     >;
 *     <
 *         TArgs = Args,
 *         Decorators extends DecoratorFunction<DnaTypes & T, any> = DecoratorFunction<DnaTypes & T, any>,
 *         TMetaArgKeys extends PropertyKey = never,
 *     >(
 *         meta: {
 *             render?: ArgsStoryFn<DnaTypes & T, TArgs & T['args']>,
 *         } & MetaInput<DnaTypes & T, TArgs, Decorators, TMetaArgKeys>
 *     ): DnaMeta<MetaTypes<DnaTypes & T, TArgs, Decorators, TMetaArgKeys>, TMetaArgKeys>;
 *   }
 * }} DnaPreview
 */

/**
 * Creates the DNA preview configuration with CSF Factories (CSF 4) support.
 *
 * It wraps the base `definePreview` of Storybook adding the DNA rendering and documentation annotations.
 * The returned preview provides type-safe `meta()` and `story()` factory methods.
 *
 * ```ts
 * // .storybook/preview.ts
 * import { definePreview } from '@chialab/storybook-dna-vite';
 *
 * export default definePreview({
 *     addons: [],
 *     parameters: { layout: 'centered' },
 * });
 * ```
 *
 * @template {PreviewAddonEntry[]} Addons
 * @param {{ addons: Addons } & ProjectAnnotations<DnaTypes & InferTypes<Addons>>} input
 * @returns {DnaPreview<DnaTypes & InferTypes<Addons>>}
 */
export function __definePreview(input) {
    return /** @type {DnaPreview<DnaTypes & InferTypes<Addons>>} */ (
        /** @type {unknown} */ (
            definePreviewBase(
                /** @type {any} */ ({
                    ...input,
                    addons: [entryPreview, entryPreviewDocs, ...(input.addons ?? [])],
                })
            )
        )
    );
}
