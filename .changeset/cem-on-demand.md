---
"@chialab/vite-plugin-cem": minor
---

The plugin can analyze the sources on demand, in dev and in builds. Before, it only ran in builds and analyzed the files of the bundle. With the new `sources` option (globs of the source files), it analyzes one module at a time and once for all the environments, discards the analysis when a source changes in dev, and gives the manifest to other plugins through its `api` (`manifest()`) and to the pages one element at a time: `virtual:custom-elements` exports the tag names (`keys`) and `load(tag)`, which imports the manifest of an element (its module, with its declaration and definition only). The types of the modules are in `@chialab/vite-plugin-cem/client`. `entrypoint`, `filter` and `tagNames` tune the analysis of the sources, and `fileName: false` emits no manifest file. Without `sources`, the plugin works as before.
