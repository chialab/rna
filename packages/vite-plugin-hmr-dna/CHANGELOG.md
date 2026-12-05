# @chialab/vite-plugin-hmr-dna

## 4.2.0

### Minor Changes

- 8d43537: Rewrite the hot module replacement of DNA components.
  
  When a module defining a component is evaluated again, the new definition is applied to the live instances: their properties keep their values, properties added by the new definition are initialized, removed properties are dropped, listeners and observers are replaced, and the instances re-render. Elements created after the update, with `document.createElement` or with the constructor of any version, use the latest definition, and components which extend the updated one re-render too.
  
  Global styles are now hot replaced: the `<style>` elements of the previous definition are removed, and the ones created for a `CSSStyleSheet` are updated when the stylesheet changes, for example when a CSS module is hot replaced with `replaceSync`.
  
  `@chialab/hmr-dna` now requires `@chialab/dna` 4.7 or later, declared as a peer dependency, and exports the `HOT_UPDATE_EVENT` name (`dna-hmr-update`), dispatched on the document after each update.
  
  `@chialab/vite-plugin-hmr-dna` now only applies to the dev server (not to builds, previews and Vitest), resolves the runtime from the plugin, dedupes `@chialab/dna`, and accepts `include` and `exclude` options. It also exports `containsComponent` and `injectHmr`, and a default export.

### Patch Changes

- Updated dependencies [8d43537]
  - @chialab/hmr-dna@4.1.0

## 4.1.7

### Patch Changes

- 896d77b: Declare the missing `vite` peer dependency (`^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0`), matching the `vite` APIs and types these plugins already use. `@chialab/vitest-csf-visual-regression` also gained a `vitest` (`^4.0.0`) peer dependency for the same reason.

## 4.1.6

### Patch Changes

- 5463f02: Update magic-string to v1.

## 4.1.5

### Patch Changes

- 2de6747: Fix `vite-plugin-hmr-dna` dependency.

## 4.1.4

### Patch Changes

- d3037b1: Add `exports` field to package.json

## 4.1.3

### Patch Changes

- b442760: Use internal custom elements analyzer.

## 4.1.2

### Patch Changes

- 5fa1b2f: Add `@chialab/hmr-dna` to optimize deps.

## 4.1.1

### Patch Changes

- 487859c: Update magic string

## 4.1.0

### Minor Changes

- 0b86d80: Update `vite` constraint.

## 4.0.0

### Major Changes

- c2edf74: Uodate to DNA v4.
- 241ba09: Update to vite 5.

### Patch Changes

- Updated dependencies [bfc24dc]
- Updated dependencies [9aa3a0d]
- Updated dependencies [b5ccc10]
- Updated dependencies [c2edf74]
  - @chialab/hmr-dna@4.0.0

## 4.0.0-alpha.1

### Major Changes

- 241ba09: Update to vite 5.

### Patch Changes

- Updated dependencies [9aa3a0d]
  - @chialab/hmr-dna@4.0.0-alpha.3

## 4.0.0-alpha.0

### Major Changes

- c2edf74: Uodate to DNA v4.

### Patch Changes

- Updated dependencies [c2edf74]
  - @chialab/hmr-dna@4.0.0-alpha.0
