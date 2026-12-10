import 'storybook/internal/csf';

declare module 'storybook/internal/csf' {
    export interface BaseAnnotations {
        /** @deprecated The stories of Storybook are deprecated: use the `csf` types, with `project`. */
        visualRegression?: import('./index').CsfVisualRegressionParams;
    }
}
