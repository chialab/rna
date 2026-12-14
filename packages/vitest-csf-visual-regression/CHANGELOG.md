# @chialab/vitest-csf-visual-regression

## 4.3.2

### Patch Changes

- Updated dependencies [25db1d5]
  - @chialab/vite-plugin-csf@0.6.0

## 4.3.1

### Patch Changes

- Updated dependencies [2420195]
- Updated dependencies [2420195]
  - @chialab/vite-plugin-csf@0.5.0

## 4.3.0

### Minor Changes

- 6a6b490: The `project` option is no longer needed with the stories of `@chialab/vite-plugin-csf`. Before, without `project`, the stories were always rendered with a Storybook framework. Now, when the config has the plugin of `@chialab/vite-plugin-csf`, the stories are composed with the project annotations of its `virtual:csf/project` module (its `project` or `preview` option) and rendered by their adapter, and the dependencies of that module are optimized. A `project` option still wins, and without both the stories are still the ones of Storybook.
  
  The `include` option is no longer needed either: when the config has the plugin of `@chialab/vite-plugin-csf`, the plugin transforms by default the stories modules of its index (its `stories` globs, from its `root`), the ones that Vitest runs with its `test.include`. Without that plugin, the default is still `**/*.stories.{js,jsx,ts,tsx}`, and an `include` option still wins.

### Patch Changes

- Updated dependencies [6a6b490]
- Updated dependencies [6a6b490]
  - @chialab/vite-plugin-csf@0.4.0

## 4.2.0

### Minor Changes

- 38eae20: With the `project` option, the plugin now tests the stories of CSF 4 modules (created with `definePreview`, `meta.story()` and `story.extend()` of `@chialab/vite-plugin-csf`) as well as the CSF 3 ones. A CSF 4 story is composed with the preview it was created from, so the `project` module is only the fallback for CSF 3 modules, while the annotations of `previewFile` are applied on top of both. The tests keep the names of the exports, so the existing screenshots are still valid, and `visualRegression` is read from the input of the story and of its meta. The `project` module can also be a preview, which is the one the stories of CSF 3 are composed with. A module with both a default export and CSF 4 stories fails with an explicit error.

### Patch Changes

- Updated dependencies [38eae20]
  - @chialab/vite-plugin-csf@0.3.0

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
