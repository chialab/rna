import { render } from '@chialab/dna';
import type { MdxRenderer } from '../options.ts';

/**
 * The default renderer of the MDX pages, compiled with the JSX of DNA: the content is a function that returns a DNA
 * template. A project that compiles its pages with another JSX runtime (`mdx.jsxImportSource`) gives its own renderer
 * (`mdx.render`).
 */
const renderMdx: MdxRenderer = (Content, props, root) => {
    render((Content as (props: object) => never)(props), root);
};

export default renderMdx;
