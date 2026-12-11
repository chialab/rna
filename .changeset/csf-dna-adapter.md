---
"@chialab/vite-plugin-csf": minor
---

New export `@chialab/vite-plugin-csf/adapters/dna`: the adapter of the stories of DNA, for the `adapter` of the project annotations, with `@chialab/dna` as an optional peer dependency. The default render of a story is its `component` with the args, a story can return a template of DNA, a string of HTML or a node, and its source is the markup of its template (`dnaSource`, a port of the source decorator of `@chialab/storybook-dna`): the properties equal to the default of their element are left out, the others are written as their attributes. `dnaAdapter` reads the properties of the elements from their classes; `createDnaAdapter({ manifest })` also reads them from the Custom Elements Manifest in the server (the markdown of the docs), for example with `loaded` of `virtual:custom-elements`. The `./adapters/*` export is the folder of the adapters of the renderers.
