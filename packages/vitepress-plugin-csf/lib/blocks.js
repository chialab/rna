/**
 * The blocks of the MDX pages: the site renders them with its own components (the `blocks` option of the plugin),
 * which take the place of this module in the pages. Imported elsewhere, they are the markdown blocks of
 * `@chialab/vite-plugin-csf`.
 */

export { definePreview } from '@chialab/vite-plugin-csf';
export {
    Alert,
    ArgTypes,
    Canvas,
    CodeGroup,
    DesignToken,
    LinkTo,
    Meta,
    TokenGrid,
} from '@chialab/vite-plugin-csf/markdown/blocks';
