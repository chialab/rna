---
"@chialab/vitepress-plugin-csf": patch
---

The local search of a build indexes the pages of the stories faster. Before, `searchRender` rendered every docs page
twice, once for the client bundle and once for the server bundle, and highlighted every code block with Shiki, only for
the search to read its text. Now a page is rendered once per build, and its code blocks are indexed as plain text: the
words in the index are the same.
