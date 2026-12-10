/**
 * The fields of the stories that the workbench reads (types only): add them to the types of `@chialab/vite-plugin-csf`
 * with `"types": ["@chialab/workbench/csf"]` in the `tsconfig.json` of the project, or with an import of this module.
 */
import type {} from '@chialab/vite-plugin-csf';

/**
 * The Vitest test files of the stories, for the tests panel: a path or a glob, or an array of them, relative to the
 * stories module, or to the Vite root when it starts with `/`. Read without running the module: literals, also through
 * constants of the module.
 */
export type VitestFiles = string | string[];

declare module '@chialab/vite-plugin-csf' {
    export interface MetaExtensions {
        /** The test files of every story of the module, and of its docs page. */
        vitest?: VitestFiles;
    }

    export interface StoryExtensions {
        /** The test files of the story, after the ones of the meta. */
        vitest?: VitestFiles;
    }
}
