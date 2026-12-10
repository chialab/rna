---
"@chialab/vite-plugin-csf": patch
---

The index of the stories keeps the parsed MDX pages while their code does not change, as it already did for the stories modules: the plugins that build the index more than once (the dynamic route, the pages, the search and the tests of a VitePress site, the export of the workbench) no longer parse every page again.
