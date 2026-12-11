---
"@chialab/vitepress-plugin-csf": patch
---

The new `markdownOptions(options, input)` gives the options of `@chialab/vite-plugin-csf/markdown` for the options of the site: its root, `blocks`, `noExternal` and plugins, with the ones of the stories and of the analysis of the elements. A project renders other pages (the READMEs of its packages, for example) with the same configuration as its site, instead of repeating it.
