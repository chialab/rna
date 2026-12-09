---
"@chialab/vite-plugin-cem": minor
---

The plugin can analyze the sources on demand, in dev and in builds. Before, it only ran in builds and analyzed the files of the bundle. With the new `sources` option (globs of the source files), it analyzes one module at a time and once per process, discards the analysis when a source changes in dev, and gives the manifest to other plugins through its `api` (`manifest()`). The new `split` option makes virtual modules of the manifest, split by tag name, so that a page loads only the data of its elements; `entrypoint`, `filter` and `tagNames` tune the analysis of the sources. `fileName: false` emits no manifest file. Without `sources`, the plugin works as before.
