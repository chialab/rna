---
"@chialab/vitepress-plugin-csf": patch
---

The theme no longer changes the sidebar: it keeps the `overscroll-behavior: contain` and the scrollbar of the default theme of VitePress again. A site that wants the scroll of the sidebar to go on to the page, or a thin scrollbar, sets them in its own theme.
