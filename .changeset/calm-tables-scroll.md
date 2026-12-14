---
"@chialab/vitepress-plugin-csf": patch
---

The tables of the API of the elements (attributes, properties, events, slots and CSS custom properties) now scroll horizontally, like the other tables of the docs, instead of being wider than the page on small screens. Before, they were forced to `display: table`, which widened the whole page on mobile. Their columns now have a minimum width, so the descriptions stay readable.
