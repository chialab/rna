---
"@chialab/vitepress-plugin-csf": patch
---

The aside with the outline of a page now has `overscroll-behavior: auto` instead of the `contain` of the default theme of VitePress. When a scroll reaches the end of the outline, it goes on to the page. The outline also shows a thin scrollbar, colored like the dividers, on a transparent track. Before, the default theme hid it. The sidebar already behaved this way.
