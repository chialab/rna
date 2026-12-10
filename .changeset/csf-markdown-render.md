---
"@chialab/vite-plugin-csf": patch
---

The `<Canvas>` of the markdown writes the source of a story without a `render` of its own: it renders the story with the `render` of its meta, or with the one of the adapter of the project, with the args of the project, of the meta and of the story, as when the story is composed. Before, such a story made the whole page fail.
