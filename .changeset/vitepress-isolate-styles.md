---
"@chialab/vitepress-plugin-csf": patch
---

The styles of the docs of VitePress (tables, lists, links, headings, …) no longer apply to the stories rendered in a docs page: the plugin adds the `postcssIsolateStyles` plugin of VitePress to the PostCSS options of the site, which the `vp-raw` class of the stories needs. A project with a PostCSS config of its own adds it there.
