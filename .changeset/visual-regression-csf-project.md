---
"@chialab/vitest-csf-visual-regression": minor
---

The `project` option is no longer needed with the stories of `@chialab/vite-plugin-csf`. Before, without `project`, the stories were always rendered with a Storybook framework. Now, when the config has the plugin of `@chialab/vite-plugin-csf`, the stories are composed with the project annotations of its `virtual:csf/project` module (its `project` or `preview` option) and rendered by their adapter, and the dependencies of that module are optimized. A `project` option still wins, and without both the stories are still the ones of Storybook.

The `include` option is no longer needed either: when the config has the plugin of `@chialab/vite-plugin-csf`, the plugin transforms by default the stories modules of its index (its `stories` globs, from its `root`), the ones that Vitest runs with its `test.include`. Without that plugin, the default is still `**/*.stories.{js,jsx,ts,tsx}`, and an `include` option still wins.
