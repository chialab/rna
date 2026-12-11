---
"@chialab/vite-plugin-csf": patch
---

The renderer of the pages in dev (`createPageRenderer`) no longer scans the HTML files of the project for the dependencies of the browser: it renders the pages in Node. Before, a page of the project that imports packages not installed at its root logged a failed dependency scan when the dev server started.
