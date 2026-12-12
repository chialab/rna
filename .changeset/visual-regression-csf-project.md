---
"@chialab/vitest-csf-visual-regression": minor
---

The `project` option is no longer needed with the stories of `@chialab/vite-plugin-csf`. Before, without `project`, the stories were always rendered with a Storybook framework. Now, when the config has the plugin of `@chialab/vite-plugin-csf`, the stories are composed with the project annotations of its `virtual:csf/project` module (its `project` or `preview` option) and rendered by their adapter, and the dependencies of that module are optimized. A `project` option still wins, and without both the stories are still the ones of Storybook.
