---
"@chialab/vitepress-plugin-csf": minor
---

The dynamic route of the pages needs no config of its own. The new default export of `@chialab/vitepress-plugin-csf/paths` is the route: `export { default } from '@chialab/vitepress-plugin-csf/paths'` in the `[id].paths.ts` file of the route. Before, the file gave `paths` the Vite config of the stories and the options of the site (`paths(viteConfig, site)`), so a site shared its options between its config and the route. Now the route reads them from the config of the site that VitePress is resolving, as `createContentLoader` of VitePress does: the Vite config of the site, with its plugin of `@chialab/vite-plugin-csf`, and the options of the plugin of the site. A server that restarts resolves its config again, and the route reads it again. `paths(viteConfig, site)` still gives the route with the config given.
