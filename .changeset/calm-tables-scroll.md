---
"@chialab/vitepress-plugin-csf": patch
---

The tables of the API of the elements (attributes, properties, events, slots and CSS custom properties) now scroll horizontally in a wrapper, which is focusable and labeled with the title of the section, instead of being wider than the page on small screens. Before, the page itself scrolled horizontally on mobile. The tables keep their native table layout and their columns have a minimum width, so the descriptions stay readable.
