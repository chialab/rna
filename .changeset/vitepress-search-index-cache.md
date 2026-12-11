---
"@chialab/vitepress-plugin-csf": patch
---

The local search of the dev server no longer shows the results of an old index. VitePress loads its index as `@localSearchIndex<locale>?v=<n>`, which Vite serves as a versioned dependency, cached by the browser for a year, and `n` starts again from 1 with every dev server: the browser kept the index of the first server it saw, and found nothing that was added after it. The dev server now serves the index without caching it.
