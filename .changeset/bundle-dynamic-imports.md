---
"@chialab/vite-plugin-csf": patch
---

A build of the `markdown` environment bundles again the modules of the packages that the pages import dynamically, as it did before 0.5.0: it no longer leaves them to Node, imported by their absolute URL. A project that wants to leave some packages out of the bundle chooses them in the `build.rolldownOptions.external` option of the environment.
