---
"@chialab/hmr-dna": major
"@chialab/vite-plugin-hmr-dna": minor
"@chialab/storybook-dna-vite": patch
---

Rewrite the hot module replacement of DNA components.

When a module defining a component is evaluated again, the new definition is applied to the live instances: their properties keep their values, properties added by the new definition are initialized, removed properties are dropped, listeners and observers are replaced, and the instances re-render. Elements created after the update, with `document.createElement` or with the constructor of any version, use the latest definition, and components which extend the updated one re-render too.

Global styles are now hot replaced: the `<style>` elements of the previous definition are removed, and the ones created for a `CSSStyleSheet` are updated when the stylesheet changes, for example when a CSS module is hot replaced with `replaceSync`.

`@chialab/hmr-dna` now requires `@chialab/dna` 4.7 or later, declared as a peer dependency, and exports the `HOT_UPDATE_EVENT` name (`dna-hmr-update`), dispatched on the document after each update.

`@chialab/vite-plugin-hmr-dna` now only applies to the dev server (not to builds, previews and Vitest), resolves the runtime from the plugin, dedupes `@chialab/dna`, and accepts `include` and `exclude` options. It also exports `containsComponent` and `injectHmr`, and a default export.
