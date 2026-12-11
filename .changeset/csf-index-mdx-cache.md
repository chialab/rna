---
"@chialab/vite-plugin-csf": patch
---

The index of the stories keeps the parsed MDX pages while their code does not change, as it already did for the stories modules: the plugins that build the index more than once (the dynamic route, the pages and the search of a VitePress site) no longer parse every page again.
