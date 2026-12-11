# @chialab/vitest-csf-visual-regression

## 4.1.1

### Patch Changes

- Updated dependencies [4b1001e]
- Updated dependencies [88352f0]
  - @chialab/vite-plugin-csf@0.2.0

## 4.1.0

### Minor Changes

- 220f4e8: Visual regression tests of the stories of `@chialab/vite-plugin-csf`, without Storybook. The new `project` option is the module of the project annotations (its default export): every story is composed with its meta and the annotations of the project (`composeStory`) and rendered by the adapter of the project, also when it has no `render` of its own; `previewFile` adds more annotations for the tests, whose decorators come after the ones of the project, and `framework` is ignored. `@chialab/vitest-csf-visual-regression/csf` adds the `visualRegression` field to the stories of `@chialab/vite-plugin-csf`, which is an optional peer dependency. The tests of the Storybook stories no longer fail to start without `previewFile` (the generated code read an undeclared variable), and `react/jsx-dev-runtime` is optimized only for them.

### Patch Changes

- Updated dependencies [bb07a3a]
- Updated dependencies [5cc0cd5]
- Updated dependencies [5cc0cd5]
- Updated dependencies [5cc0cd5]
- Updated dependencies [17fba0c]
- Updated dependencies [2e1ea29]
- Updated dependencies [5cc0cd5]
- Updated dependencies [72dfafb]
- Updated dependencies [3f1ebd1]
- Updated dependencies [2e1ea29]
- Updated dependencies [2e1ea29]
- Updated dependencies [2e1ea29]
- Updated dependencies [2e1ea29]
- Updated dependencies [e6c81fb]
- Updated dependencies [aeac443]
- Updated dependencies [aeac443]
- Updated dependencies [aeac443]
  - @chialab/vite-plugin-csf@0.1.0

## 4.0.3

### Patch Changes

- 896d77b: Declare the missing `vite` peer dependency (`^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0`), matching the `vite` APIs and types these plugins already use. `@chialab/vitest-csf-visual-regression` also gained a `vitest` (`^4.0.0`) peer dependency for the same reason.
- 8cf48f2: Widen the supported `vitest` range to include `^5.0.0`, in addition to the versions already supported: the `vitest` peer dependency of `@chialab/vitest-axe` and `@chialab/vitest-csf-visual-regression`, and the `@vitest/browser-webdriverio` dependency of `@chialab/vitest-provider-browserstack`.

## 4.0.2

### Patch Changes

- 5463f02: Update magic-string to v1.

## 4.0.1

### Patch Changes

- d3037b1: Add `exports` field to package.json

## 4.0.0

### Major Changes

- 815df4d: First release.
