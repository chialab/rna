---
"@chialab/vitest-csf-visual-regression": minor
---

Visual regression tests of the stories of `@chialab/vite-plugin-csf`, without Storybook. The new `project` option is the module of the project annotations (its default export): every story is composed with its meta and the annotations of the project (`composeStory`) and rendered by the adapter of the project, also when it has no `render` of its own; `previewFile` adds more annotations for the tests, whose decorators come after the ones of the project, and `framework` is ignored. `@chialab/vitest-csf-visual-regression/csf` adds the `visualRegression` field to the stories of `@chialab/vite-plugin-csf`, which is an optional peer dependency. The tests of the Storybook stories no longer fail to start without `previewFile` (the generated code read an undeclared variable), and `react/jsx-dev-runtime` is optimized only for them.
