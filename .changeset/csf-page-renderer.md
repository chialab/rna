---
"@chialab/vite-plugin-csf": minor
"@chialab/vitepress-plugin-csf": patch
---

`createPageRenderer` of `@chialab/vite-plugin-csf/markdown` keeps a dev server of the markdown environment: its `render(input)` gives the pages of every variant, like `renderPageVariants`, but renders again only the modules whose files changed since the last render. In dev, the VitePress pages and their "Copy as Markdown" markdown come from one renderer of the site: a save no longer builds every page again, and asking the markdown of a page no longer starts a build.
