import Prism from 'prismjs';

// The language components of Prism extend the global `Prism`, which the package only defines under Node's `global`.
// They are loaded one after the other, once it exists: a bundle would run them in any order.
(globalThis as { Prism?: typeof Prism }).Prism = Prism;

await import('prismjs/components/prism-bash.js');
await import('prismjs/components/prism-css.js');
await import('prismjs/components/prism-json.js');
await import('prismjs/components/prism-typescript.js');
await import('prismjs/components/prism-jsx.js');
await import('prismjs/components/prism-tsx.js');

// No grammar for Svelte: its markup is close enough to HTML.
Prism.languages.svelte = Prism.languages.extend('markup', {});
