---
"@chialab/vitepress-plugin-csf": minor
---

The local search of VitePress indexes the pages of the stories and of the docs with nothing to configure. Before, the config of the site gave the search the render of those pages: `themeConfig.search.options._render: searchRender(viteConfig, site)`. Now the dynamic route (`paths`) gives it to the search when the provider is `local`. A `_render` of the config of the site is kept, and renders the other pages. `searchRender` is no longer exported.

`entryLinks` is removed. It gave the links of all the entries by their id, to rewrite the links of a site, such as the links of Storybook, which the theme now opens on the page of their entry. `entryLink(route, entry)` still gives the link of one entry.
