---
"@chialab/vite-plugin-csf": patch
---

The build of the markdown bundles every package with the pages, instead of importing the packages from `node_modules` by their paths: on Windows, Node did not import an absolute path (`C:/…`), and every page failed. The plugins of the markdown environment now apply to every package in a build; the `noExternal` option only matters in dev.
