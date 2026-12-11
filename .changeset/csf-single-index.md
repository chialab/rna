---
"@chialab/vite-plugin-csf": minor
"@chialab/vitepress-plugin-csf": patch
---

The stories and the MDX pages of a project have one index, `virtual:csf/index`, made from the new `stories` and `docs` options of the plugin, instead of a module for every glob imported with `?csf`. The index is built once and again only after a change of an MDX page or of a stories module, and the other plugins read it with the `api` of the plugin (`csfApiOf(config)?.index()`). `importers` imports the MDX pages too with `pages`, and `sources` has the source code of the stories only with `sources`: a build without it, like the one of a VitePress site, no longer emits a chunk of sources for every stories module. In the environments that render the pages on the server, `importers` and `sources` are empty. The `tree` of the index, `loadStory`, `mountStory`, `mountStoryOf`, the `route` option, `buildStoriesIndex`, `buildDocsIndex`, `buildIndexTree` and `createIndexWatcher` are removed: `buildIndex` indexes any globs in Node, and `findStory` loads a story with a given index. The VitePress plugin uses the index of the plugin instead of its own.
