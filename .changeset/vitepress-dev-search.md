---
"@chialab/vitepress-plugin-csf": patch
---

The local search of the dev server finds the docs pages again. `searchRender` indexed them with the render of every docs page, which kept the index waiting for seconds and dropped every docs page from it when the render failed. In the dev server it now indexes their MDX source, without its imports, exports and blocks (`sourceMarkdown`): the index is ready in a couple of seconds. The build still indexes the rendered pages, with the sources of the stories and the API of the elements.
