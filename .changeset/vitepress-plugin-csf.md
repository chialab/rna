---
"@chialab/vitepress-plugin-csf": minor
---

New package: the CSF stories and the MDX docs of web components as pages of a VitePress site, with its default theme. Its default export is the plugins of the site (`vite.plugins`), `paths` the dynamic route of the pages, `/theme` the theme: a page for every story (the story in a frame with viewports and color vision simulations, the globals, the controls, the source rendered with the args, an axe check and the unit tests) and for every MDX page (the stories live, the API of the elements, a "Copy as Markdown" button), and the sidebar with the badges of the tags. The `markdown` option gives the rendering of the MDX pages the Vite plugins and the bundled packages that their modules need, and the negations of the globs of `cem.sources` (`!**/*.test.ts`) keep working. The theme and the modules of the stories are bundled in the render of the pages, also when the package is installed and not linked: they import virtual modules.
