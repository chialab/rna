import '@chialab/vite-plugin-csf';

declare module '@chialab/vite-plugin-csf' {
    export interface StoryExtensions {
        /** The options of the visual regression test of the story. */
        visualRegression?: import('./index').CsfVisualRegressionParams;
    }
}
