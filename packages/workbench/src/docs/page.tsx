import { Component, customElement, property, type Template } from '@chialab/dna';

/**
 * The page of the docs: the content of the MDX page and its "On this page" list. A project extends it to add its own
 * parts around the page (a footer, a banner…), like the `DocsContainer` of Storybook, and gives the module of its
 * element to the `docsPage` option of the workbench:
 *
 * ```tsx
 * @customElement('my-docs-page')
 * export default class MyDocsPage extends DocsPage {
 *     render() {
 *         return (
 *             <>
 *                 {super.render()}
 *                 <footer>…</footer>
 *             </>
 *         );
 *     }
 * }
 * ```
 *
 * The content of the MDX page is rendered in {@link DocsPage.content}, the list in {@link DocsPage.toc}: the template
 * places them, and must not render their children.
 */
@customElement('wb-docs-page')
export class DocsPage extends Component {
    /** The element of the content of the MDX page. */
    readonly content: HTMLElement = document.createElement('article');
    /** The element of the "On this page" list. */
    readonly toc: HTMLElement = document.createElement('nav');
    /** The page has an "On this page" list (two headings at least). */
    @property({ type: Boolean }) outline = false;

    render(): Template {
        return (
            <div class="wb:flex wb:items-start wb:justify-center">
                <article
                    ref={this.content}
                    class="wb-docs-content wb:min-w-0 wb:max-w-[52rem] wb:flex-[0_1_52rem] wb:p-8"
                />
                <nav
                    ref={this.toc}
                    class="wb:sticky wb:top-0 wb:hidden wb:max-h-screen wb:w-60 wb:flex-none wb:overflow-y-auto wb:py-8 wb:pr-6 wb:text-[0.8125rem] wb:min-[1100px]:[&:not([hidden])]:block"
                    aria-label="On this page"
                    hidden={!this.outline}
                />
            </div>
        );
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'wb-docs-page': DocsPage;
    }
}

export default DocsPage;
