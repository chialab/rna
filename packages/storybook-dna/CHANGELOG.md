# @chialab/storybook-dna

## 10.1.12

### Patch Changes

- 8d23fca: A class can hide a member that it inherits: it declares it again with `@internal` or `@ignore`, for example `/** @internal */ declare autoFocus: boolean;`. The `superclass` of the class has a new `overrides` key in the manifest, with what changes for the inherited members by their name (`{ "autoFocus": { "privacy": "private" } }`), also in the classes that extend it. The inherited members stay as they are in the superclass: who shows them merges the overrides, with `mergeOverrides(declaration)` of `@chialab/cem-analyzer/helpers`. The docs and the controls of the stories do it, and leave out these members and their attributes.
  
  A member is declared again with `declare`, `override`, `@override` or `@inheritdoc`: the other internal members are not in the manifest, as before.

## 10.1.11

### Patch Changes

- 80c4dd9: Export `vnodeToString` method.

## 10.1.10

### Patch Changes

- 454faf7: Improve cem to arg types convertion.

## 10.1.9

### Patch Changes

- 19f7ee6: Improve SSR support.

## 10.1.8

### Patch Changes

- d54f538: Use helpers from CEM Analyzer.

## 10.1.7

### Patch Changes

- d3037b1: Add `exports` field to package.json

## 10.1.6

### Patch Changes

- b442760: Use internal custom elements analyzer.

## 10.1.5

### Patch Changes

- 5a32715: Use `emitTransformCode` in story source decorator.

## 10.1.4

### Patch Changes

- 835b038: Fix story decorator to support Storybook 9 code panel.

## 10.1.3

### Patch Changes

- bcd61ee: Add `display: contents` to wrapper div.

## 10.1.2

### Patch Changes

- 4f87164: Pass default arguments to `renderStory`.

## 10.1.1

### Patch Changes

- b485947: Expose a `renderStory` utility method for portable stories.

## 10.1.0

### Minor Changes

- a9a9ceb: Add support for portable stories.

## 10.0.0

### Major Changes

- 06c9bc9: Add support for Storybook 10

## 9.0.1

### Patch Changes

- fcc787b: Add portable stories.

## 9.0.0

### Major Changes

- 9ebe839: Add support for Storybook 9.

## 8.1.0

### Minor Changes

- 8f0e5df: Prepare for Storybook 9.

## 8.0.9

### Patch Changes

- 7461316: Exclude `style` elements from source decorator.

## 8.0.8

### Patch Changes

- 162333c: Fix `Fragment` in source decorator.

## 8.0.7

### Patch Changes

- aa9d45f: Pass prototype to `toAttribute` method.

## 8.0.6

### Patch Changes

- 55da216: Cleanup canvas render state.

## 8.0.5

### Patch Changes

- 4c32d89: Correctly teardown canvas stories.

## 8.0.4

### Patch Changes

- 72107ff: Fix source decorator with `null` nodes.

## 8.0.3

### Patch Changes

- 3fad3de: Improve source decorator.

## 8.0.2

### Patch Changes

- 69c4c50: Add JSX source decorator support.

## 8.0.1

### Patch Changes

- e3f47a0: Story component should be the tag name.

## 8.0.0

### Major Changes

- 241ba09: Update to storybook 8.

### Minor Changes

- abc0081: Support `@locale` jsdoc tag.
- 4002a62: Support `@icon` jsdoc tag.
- c2edf74: Update to DNA 4.
- 1834dca: Collect manifest data from superClass manifest.

### Patch Changes

- 45b4691: Handle dates in source decorator.
- bfc24dc: Fix DNA dependency constraint.
- b5ccc10: Update DNA dependency.
- adae541: Change `@state` analysis for custom elements manifest.
- f2e6fa2: Handle unnamed slots documentation.
- 434edf6: Fix source decorator.

## 8.0.0-alpha.8

### Minor Changes

- 1834dca: Collect manifest data from superClass manifest.

## 8.0.0-alpha.7

### Minor Changes

- 4002a62: Support `@icon` jsdoc tag.

## 8.0.0-alpha.6

### Patch Changes

- f2e6fa2: Handle unnamed slots documentation.

## 8.0.0-alpha.5

### Major Changes

- 241ba09: Update to storybook 8.

### Minor Changes

- abc0081: Support `@locale` jsdoc tag.

## 7.1.0-alpha.4

### Patch Changes

- 45b4691: Handle dates in source decorator.

## 7.1.0-alpha.3

### Patch Changes

- adae541: Change `@state` analysis for custom elements manifest.
- 434edf6: Fix source decorator.

## 7.1.0-alpha.2

### Patch Changes

- bfc24dc: Fix DNA dependency constraint.

## 7.1.0-alpha.1

### Patch Changes

- b5ccc10: Update DNA dependency.

## 7.1.0-alpha.0

### Minor Changes

- c2edf74: Update to DNA 4.
