import type { CsfVisualRegressionParams } from '@chialab/vitest-csf-visual-regression';
import { composeStory } from './compose.ts';
import type { ProjectAnnotations, StoryAnnotations } from './types.ts';

declare module './stories.ts' {
    interface StoryExtensions {
        /** Options of the visual regression test of the story (`@chialab/vitest-csf-visual-regression`). */
        visualRegression?: CsfVisualRegressionParams;
    }
}

/** The module that `@chialab/vitest-csf-visual-regression` loads as its `framework` option. */
export interface VisualRegressionFramework {
    setProjectAnnotations(annotations: Partial<ProjectAnnotations> | Partial<ProjectAnnotations>[]): {
        beforeAll(): Promise<void>;
    };
    renderStory(story: StoryAnnotations, rootElement: HTMLElement): Promise<void>;
}

/**
 * The stories as visual regression tests: the exports of the `framework` module of
 * `@chialab/vitest-csf-visual-regression`, which renders the stories with the annotations of the project.
 *
 * ```ts
 * import { createFramework } from '@chialab/vite-plugin-csf/visual-regression';
 * import project from './project.ts';
 *
 * export const { setProjectAnnotations, renderStory } = createFramework(project);
 * ```
 *
 * The annotations of the preview file of the plugin are added to the ones of the project, the decorators after them.
 * The story is rendered without the annotations of its default export, as the plugin always did: it only receives the
 * story object. Importing this module also adds the `visualRegression` field to the stories.
 */
export function createFramework(project: ProjectAnnotations): VisualRegressionFramework {
    let current = project;

    return {
        setProjectAnnotations(annotations) {
            const list = Array.isArray(annotations) ? annotations : [annotations];
            current = { ...project };
            for (const item of list) {
                const source = (item as { default?: Partial<ProjectAnnotations> }).default ?? item;
                current = {
                    ...current,
                    ...source,
                    decorators: [...(current.decorators ?? []), ...(source.decorators ?? [])],
                };
            }
            return { beforeAll: async () => undefined };
        },
        async renderStory(story, rootElement) {
            await composeStory('Story', story, {}, current).run({ canvasElement: rootElement });
        },
    };
}
