---
"@chialab/vite-plugin-csf": patch
"@chialab/vitepress-plugin-csf": patch
---

The `parameters.controls.include` and `parameters.controls.exclude` of a story choose its controls, as in Storybook: names, or a regular expression. Before, they were ignored. `@chialab/vite-plugin-csf` exports `filterControls(argTypes, args, parameters)` for the other viewers.
