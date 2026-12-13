---
"@chialab/vite-plugin-cem": patch
---

The hooks that resolve and load the modules of the elements (`virtual:custom-elements`) declare a filter of their ids, and with `sources` the analysis declares that it skips the modules of `node_modules`: the bundler no longer calls the plugin for every other import and module, which makes the builds faster. The modules and the analysis do not change.
