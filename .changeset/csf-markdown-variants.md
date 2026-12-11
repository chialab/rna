---
"@chialab/vite-plugin-csf": minor
---

The `variants` option of `@chialab/vite-plugin-csf/markdown` renders every MDX page with other sets of blocks too, from the same build: a variant is a module of blocks like `components`, or `null` for the blocks of the package alone. `api.render(files, variant)` gives the markdown of a variant, and the new `renderPageVariants` the pages of every variant at once (`renderPages` still gives the ones of `components`). In dev, the blocks of `components` are found also when the dev server of Vite does not know the exports of their module.
