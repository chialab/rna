---
"@chialab/workbench": patch
---

The dev server no longer reloads the page on its first load, and the docs page is defined once. The modules of the project that the pages import through virtual modules (`project`, `docsPage`, `mdx.render`) are scanned for the dependencies to optimize, so their imports (`@chialab/vite-plugin-csf/decorators`, `@chialab/workbench/blocks`) are no longer found late. The workbench is no longer pre-bundled: the blocks that the project imports were an optimized copy of the modules of the pages, which defined `wb-docs-page` again.
