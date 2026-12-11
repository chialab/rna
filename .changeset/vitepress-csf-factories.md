---
"@chialab/vitepress-plugin-csf": minor
---

The site renders the stories of CSF 4 (`definePreview`, `meta.story()`, `story.extend()` of `@chialab/vite-plugin-csf`): the frame and the docs compose each story with the annotations of the preview it was created from, and the stories of CSF 3 with the `project` of the plugin, as before. In both cases the site adds the controls of the element and its own decorators on top, and the source shown for a story is made by the adapter of the preview of that story. `@chialab/vitepress-plugin-csf/blocks` exports `definePreview` and the types `Preview`, `PreviewMeta` and `PreviewStory`, so a project can write its previews and stories importing from one module.
