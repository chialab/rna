# @chialab/hmr-dna

## 4.1.1

### Patch Changes

- dd60f1d: Support the versions of DNA that keep the listeners and the observers of each class apart, instead of sharing them by tag name. With them, a hot update removed the listeners and the observers of the new definition, as if they were the ones of the previous definition.

## 4.1.0

### Minor Changes

- 8d43537: Rewrite the hot module replacement of DNA components.
  
  When a module defining a component is evaluated again, the new definition is applied to the live instances: their properties keep their values, properties added by the new definition are initialized, removed properties are dropped, listeners and observers are replaced, and the instances re-render. Elements created after the update, with `document.createElement` or with the constructor of any version, use the latest definition, and components which extend the updated one re-render too.
  
  Global styles are now hot replaced: the `<style>` elements of the previous definition are removed, and the ones created for a `CSSStyleSheet` are updated when the stylesheet changes, for example when a CSS module is hot replaced with `replaceSync`.
  
  `@chialab/hmr-dna` now requires `@chialab/dna` 4.7 or later, declared as a peer dependency, and exports the `HOT_UPDATE_EVENT` name (`dna-hmr-update`), dispatched on the document after each update.
  
  `@chialab/vite-plugin-hmr-dna` now only applies to the dev server (not to builds, previews and Vitest), resolves the runtime from the plugin, dedupes `@chialab/dna`, and accepts `include` and `exclude` options. It also exports `containsComponent` and `injectHmr`, and a default export.

## 4.0.3

### Patch Changes

- d3037b1: Add `exports` field to package.json

## 4.0.2

### Patch Changes

- b442760: Use internal custom elements analyzer.

## 4.0.1

### Patch Changes

- ba091fd: Move `Symbol.metadata` to the proxy constructor.

## 4.0.0

### Major Changes

- c2edf74: Uodate to DNA v4.

### Patch Changes

- bfc24dc: Fix DNA dependency constraint.
- 9aa3a0d: Replace `forceUpdate` with `requestUpdate`.
- b5ccc10: Update DNA dependency.

## 4.0.0-alpha.3

### Patch Changes

- 9aa3a0d: Replace `forceUpdate` with `requestUpdate`.

## 4.0.0-alpha.2

### Patch Changes

- bfc24dc: Fix DNA dependency constraint.

## 4.0.0-alpha.1

### Patch Changes

- b5ccc10: Update DNA dependency.

## 4.0.0-alpha.0

### Major Changes

- c2edf74: Uodate to DNA v4.

## 3.0.1

### Patch Changes

- 051c63a: Correctly define non-dna components when using hmr.
