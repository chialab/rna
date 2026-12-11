---
"@chialab/vite-plugin-csf": minor
---

The new `preview` option of the Vite plugin is the module of the preview of the project (`definePreview`), and the project annotations when `project` is not set. The new `previewId` option is a specifier that resolves to it (`#stories/preview`), for stories that cannot import the preview by a path of their own package, as in a monorepo with one preview at its root: the project no longer needs a plugin of its own to resolve it.
