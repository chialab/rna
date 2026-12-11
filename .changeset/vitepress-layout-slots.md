---
"@chialab/vitepress-plugin-csf": patch
---

The `Layout` of the theme now passes its slots to the layout of the default theme of VitePress. Before, a site that rendered it with slots (`h(theme.Layout, null, { 'layout-bottom': () => h(Footer) })`) lost them; now the layout slots of VitePress (`layout-bottom`, `doc-before`, `nav-bar-content-after`, …) extend the layout, for example with a footer of the site.
