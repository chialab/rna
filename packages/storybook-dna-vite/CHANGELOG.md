# @chialab/storybook-dna-vite

## 10.0.14

### Patch Changes

- Updated dependencies [f931d4b]
- Updated dependencies [d5f29ff]
  - @chialab/cem-analyzer@0.2.0

## 10.0.13

### Patch Changes

- 8d43537: Rewrite the hot module replacement of DNA components.
  
  When a module defining a component is evaluated again, the new definition is applied to the live instances: their properties keep their values, properties added by the new definition are initialized, removed properties are dropped, listeners and observers are replaced, and the instances re-render. Elements created after the update, with `document.createElement` or with the constructor of any version, use the latest definition, and components which extend the updated one re-render too.
  
  Global styles are now hot replaced: the `<style>` elements of the previous definition are removed, and the ones created for a `CSSStyleSheet` are updated when the stylesheet changes, for example when a CSS module is hot replaced with `replaceSync`.
  
  `@chialab/hmr-dna` now requires `@chialab/dna` 4.7 or later, declared as a peer dependency, and exports the `HOT_UPDATE_EVENT` name (`dna-hmr-update`), dispatched on the document after each update.
  
  `@chialab/vite-plugin-hmr-dna` now only applies to the dev server (not to builds, previews and Vitest), resolves the runtime from the plugin, dedupes `@chialab/dna`, and accepts `include` and `exclude` options. It also exports `containsComponent` and `injectHmr`, and a default export.
- Updated dependencies [ffe745b]
- Updated dependencies [8d43537]
- Updated dependencies [5289fd0]
  - @chialab/cem-analyzer@0.1.9
  - @chialab/vite-plugin-hmr-dna@4.2.0

## 10.0.12

### Patch Changes

- 52e9718: Improve plugin transform filter.
- aacb3f7: Widen the optional `rolldown` peer dependency range from the `^1.0.0-rc.0` pre-release to `^1.0.0`, now that rolldown has a stable 1.x release. `@chialab/vite-plugin-cem` and `@chialab/vite-plugin-isolated-decl` also gained a missing `vite` peer dependency declaration (`^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0`), matching the `vite` APIs they already use.
- Updated dependencies [68bf122]
- Updated dependencies [896d77b]
  - @chialab/cem-analyzer@0.1.8
  - @chialab/vite-plugin-hmr-dna@4.1.7

## 10.0.11

### Patch Changes

- 5463f02: Update magic-string to v1.
- Updated dependencies [5463f02]
  - @chialab/vite-plugin-hmr-dna@4.1.6

## 10.0.10

### Patch Changes

- 0d1cd0d: Add support for Vite 8.

## 10.0.9

### Patch Changes

- cf94a8a: Use rolldown if available with Vite 8.

## 10.0.8

### Patch Changes

- 8085726: Remove oxc-parser dependency.

## 10.0.7

### Patch Changes

- 641a923: Remove `@rollup/pluginutils` dependency.

## 10.0.6

### Patch Changes

- 7583f42: Apply `vite:storybook-cem` to builds.

## 10.0.5

### Patch Changes

- a4f50eb: Remove `remark-gfm` dependency.
- Updated dependencies [2de6747]
  - @chialab/vite-plugin-hmr-dna@4.1.5

## 10.0.4

### Patch Changes

- d3037b1: Add `exports` field to package.json
- Updated dependencies [d3037b1]
  - @chialab/vite-plugin-hmr-dna@4.1.4
  - @chialab/storybook-dna@10.1.7
  - @chialab/cem-analyzer@0.1.1

## 10.0.3

### Patch Changes

- b442760: Use internal custom elements analyzer.
- Updated dependencies [b442760]
  - @chialab/storybook-dna@10.1.6
  - @chialab/vite-plugin-hmr-dna@4.1.3

## 10.0.2

### Patch Changes

- e88fa86: Support web components analyzer v0.11.0.

## 10.0.1

### Patch Changes

- 1f2f83b: Optimize DNA jsx runtimes.

## 10.0.0

### Major Changes

- 06c9bc9: Add support for Storybook 10

### Patch Changes

- Updated dependencies [06c9bc9]
  - @chialab/storybook-dna@10.0.0

## 9.0.3

### Patch Changes

- f2e59a0: Change vite constraint to include 7.x

## 9.0.2

### Patch Changes

- 9b6b211: Remove deprecated packages from `optimizeDeps`.

## 9.0.1

### Patch Changes

- fcc787b: Add portable stories.
- Updated dependencies [fcc787b]
  - @chialab/storybook-dna@9.0.1

## 9.0.0

### Major Changes

- 9ebe839: Add support for Storybook 9.

### Patch Changes

- Updated dependencies [9ebe839]
  - @chialab/storybook-dna@9.0.0

## 8.2.0

### Minor Changes

- 8f0e5df: Prepare for Storybook 9.

### Patch Changes

- Updated dependencies [8f0e5df]
  - @chialab/storybook-dna@8.1.0

## 8.1.2

### Patch Changes

- 8530775: Fix package type.
- 487859c: Update magic string
- 0b616fe: Update dependencies
- Updated dependencies [7461316]
- Updated dependencies [487859c]
  - @chialab/storybook-dna@8.0.9
  - @chialab/vite-plugin-hmr-dna@4.1.1

## 8.1.1

### Patch Changes

- 3e2e94f: Update custom elements manifest analyzer version.

## 8.1.0

### Minor Changes

- 0b86d80: Update `vite` constraint.

### Patch Changes

- Updated dependencies [0b86d80]
- Updated dependencies [3096ac4]
  - @chialab/vite-plugin-hmr-dna@4.1.0
  - @chialab/manifest-analyzer-dna-plugin@3.2.0

## 8.0.2

### Patch Changes

- 2153609: Ensure esm module loader is used to import vite.

## 8.0.1

### Patch Changes

- 8f3ee48: Use typescript module as dependency.
- Updated dependencies [72107ff]
- Updated dependencies [8f3ee48]
  - @chialab/storybook-dna@8.0.4
  - @chialab/manifest-analyzer-dna-plugin@3.1.1

## 8.0.0

### Major Changes

- 241ba09: Update to storybook 8.

### Minor Changes

- c2edf74: Update to DNA 4.

### Patch Changes

- Updated dependencies [45b4691]
- Updated dependencies [241ba09]
- Updated dependencies [c2edf74]
- Updated dependencies [abc0081]
- Updated dependencies [bfc24dc]
- Updated dependencies [4002a62]
- Updated dependencies [c2edf74]
- Updated dependencies [1834dca]
- Updated dependencies [b5ccc10]
- Updated dependencies [c2edf74]
- Updated dependencies [adae541]
- Updated dependencies [241ba09]
- Updated dependencies [f2e6fa2]
- Updated dependencies [434edf6]
  - @chialab/storybook-dna@8.0.0
  - @chialab/manifest-analyzer-dna-plugin@3.1.0
  - @chialab/vite-plugin-hmr-dna@4.0.0

## 8.0.0-alpha.1

### Major Changes

- 241ba09: Update to storybook 8.

### Patch Changes

- Updated dependencies [241ba09]
- Updated dependencies [abc0081]
- Updated dependencies [241ba09]
  - @chialab/storybook-dna@8.0.0-alpha.5
  - @chialab/manifest-analyzer-dna-plugin@3.1.0-alpha.2
  - @chialab/vite-plugin-hmr-dna@4.0.0-alpha.1

## 7.1.0-alpha.0

### Minor Changes

- c2edf74: Update to DNA 4.

### Patch Changes

- Updated dependencies [c2edf74]
- Updated dependencies [c2edf74]
- Updated dependencies [c2edf74]
  - @chialab/manifest-analyzer-dna-plugin@3.0.1-alpha.0
  - @chialab/storybook-dna@7.1.0-alpha.0
  - @chialab/vite-plugin-hmr-dna@4.0.0-alpha.0
