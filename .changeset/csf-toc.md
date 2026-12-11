---
"@chialab/vite-plugin-csf": minor
"@chialab/vitepress-plugin-csf": patch
"@chialab/workbench": patch
---

`@chialab/vite-plugin-csf/toc` is the navigation of the stories that the viewers share: `buildToc` groups the entries in sections and components, the docs page first, in the configured `order` and without the entries with a hidden tag, or lists only the entries that a search scores, the best first; `compareTitles` compares two titles in that order. The sidebar of the workbench, its prerendered pages and the sidebar and the footer of the VitePress pages use it instead of their own copies, with the same order as before.
