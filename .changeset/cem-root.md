---
"@chialab/vite-plugin-cem": minor
---

The new `root` option is the folder of the globs of `sources`. Before, they were always relative to the Vite root, and they still are by default. Set it in a config that another config extends with a different root, like the one of a VitePress site, so that both analyze the same sources.
