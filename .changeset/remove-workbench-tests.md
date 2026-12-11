---
"@chialab/vite-plugin-csf": minor
"@chialab/vitepress-plugin-csf": minor
---

The stories are shown by VitePress alone: the workbench and `@chialab/vite-plugin-csf-llms` are gone, and so are the unit tests of the stories. `@chialab/vite-plugin-csf` no longer exports `/tests` and `/tests/protocol` (the Vitest runner of the dev server and its messages), and `vitest` is no longer a peer dependency. `@chialab/vitepress-plugin-csf` has no `tests` option and no tests panel on the page of a story, and no longer depends on `vitest`. It exports `/blocks`, the blocks of the MDX pages (`Meta`, `Canvas`, `ArgTypes`, `LinkTo`, `DesignToken`, `TokenGrid`, …) and the types of the stories (`Meta`, `StoryObj`, …), for the projects that imported them from `@chialab/workbench/blocks`; it is also the default of the `blocks` option.
