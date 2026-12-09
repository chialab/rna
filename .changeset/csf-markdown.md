---
"@chialab/vite-plugin-csf-markdown": minor
---

New package: the MDX docs of CSF stories as static markdown (READMEs, `llms.txt`, a markdown copy of the docs). The pages are compiled with markdown blocks (`<Meta>`, `<Canvas>`, `<ArgTypes>`, code groups and alerts of VitePress, …) and rendered in Node by a `markdown` environment of Vite: in a build it is built with the client, in parallel, and the markdown of every page is written to `outDir` and given to the `api` of the plugin (`render(files)`); in dev a page is rendered only when the `api` asks for it. `<Canvas>` writes the source of a story with the adapter of the project annotations of `@chialab/vite-plugin-csf`, `<ArgTypes>` the API of an element from `virtual:custom-elements` of `@chialab/vite-plugin-cem`, when the config has it. A project replaces or adds blocks with the `components` option (`@chialab/vite-plugin-csf-markdown/blocks` has the blocks and `storyOf`, `/render` how React elements become markdown).
