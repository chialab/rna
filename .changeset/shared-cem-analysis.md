---
"@chialab/vite-plugin-cem": minor
"@chialab/vitepress-plugin-csf": patch
---

The api of `cemPlugin` has `use(other)`: an instance of the plugin uses the analysis of another one, with the same root and `sources`, instead of analyzing the sources again. In a build of a site, `vitepress-plugin-csf` builds the markdown of the docs pages with the Vite config of their root, which had its own instance of the plugin and analyzed the elements a second time: it now uses the analysis of the site. The markdown and the site do not change.
