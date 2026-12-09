import Prism from 'prismjs';
import './prism.ts';
import './highlight.css';

/** Highlight code as HTML (to be used as `innerHTML` of a `<code>`). */
export function highlight(code: string, language = 'tsx'): string {
    const grammar = Prism.languages[language];
    return grammar ? Prism.highlight(code, grammar, language) : code.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

/** Highlight every `<code class="language-*">` under a node. */
export function highlightAll(root: ParentNode): void {
    Prism.highlightAllUnder(root);
}

/** A highlighted `<code>` element, ready to be used as a JSX child. */
export function codeElement(code: string, language = 'tsx'): HTMLElement {
    const element = document.createElement('code');
    element.innerHTML = highlight(code, language);
    return element;
}
