---
"@chialab/vitest-csf-visual-regression": minor
---

With the `project` option, the plugin now tests the stories of CSF 4 modules (created with `definePreview`, `meta.story()` and `story.extend()` of `@chialab/vite-plugin-csf`) as well as the CSF 3 ones. A CSF 4 story is composed with the preview it was created from, so the `project` module is only the fallback for CSF 3 modules, while the annotations of `previewFile` are applied on top of both. The tests keep the names of the exports, so the existing screenshots are still valid, and `visualRegression` is read from the input of the story and of its meta. The `project` module can also be a preview, which is the one the stories of CSF 3 are composed with. A module with both a default export and CSF 4 stories fails with an explicit error.
