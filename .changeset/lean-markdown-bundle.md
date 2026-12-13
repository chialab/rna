---
"@chialab/vite-plugin-csf": patch
---

A build of the `markdown` environment no longer bundles the modules of the packages that the pages import dynamically (a worker, a renderer, the grammars of a language, that rendering to markdown does not load): like in dev, they are left to Node, imported by their absolute URL, but the packages of `noExternal`. The bundle is marked as ES modules (`package.json`), so Node does not look at the syntax of its files, and the module runner of the pages maps their stack traces itself (`sourcemapInterceptor: 'prepareStackTrace'`), without enabling the source maps of Node for every module. The markdown of the pages does not change; the build of the markdown of the Catalog site takes a third less time and memory.
