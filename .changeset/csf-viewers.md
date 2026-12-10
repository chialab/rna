---
"@chialab/vite-plugin-csf": minor
---

The modules that the viewers of the stories share: `/config` (what a viewer shows: order and tags of the navigation, viewports, color vision simulations, globals, with `PREVIEW_DEFAULTS`, `resolveConfig` and `defineConfig`), `/protocol` (the `csf:*` messages between a page and the frame of a story, and the URL of the frame), `/preview` (`applyGlobals` and how the docs show a story), `/elements` (the controls of the elements of `@chialab/vite-plugin-cem` for the composition of the stories), `/tests` (the Vitest runner of the dev server for the `vitest` field of the stories; `vitest` is an optional peer dependency) and `/tests/protocol` (its messages and helpers).
