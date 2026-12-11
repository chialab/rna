---
"@chialab/vitepress-plugin-csf": patch
---

The docs pages are rendered when they are needed. In the dev server, a docs page is rendered when it is opened, instead of rendering every page before the server starts: the server starts in about 2 seconds instead of 7 on a site of a hundred pages. In a build, the render of the pages starts with the dynamic route and goes on while VitePress bundles the site, and the server bundle no longer renders them again. The markdown of the pages and the site now share one analysis of the elements. The pages of the dynamic route need the plugins of the site, which fill them. In the dev server, the assets that the markdown of a page links from the root of the project (`import cover from './cover.webp?url'`) are now found.
