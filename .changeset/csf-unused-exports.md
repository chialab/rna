---
"@chialab/vite-plugin-csf": minor
"@chialab/vitepress-plugin-csf": minor
---

The exports that nothing used are removed. `@chialab/vite-plugin-csf/config` no longer has `defineConfig`, the helper of a configuration file that the plugin no longer reads, nor `resolveConfig`. `@chialab/vite-plugin-csf/protocol` no longer has `sameGlobals`.

`csfApiOf` of `@chialab/vite-plugin-csf/vite` takes the plugins of a config instead of the config, and finds the plugin also in nested lists: `csfApiOf(config.plugins)` works with a resolved config and with a config as it is written (`PluginOption`). `@chialab/vitepress-plugin-csf` finds the plugin with it.

The main export of `@chialab/vitepress-plugin-csf` is the plugin of the site and the types of its options. `paths`, `resolveOptions`, `ROUTE`, `docsPlaceholder`, `entryLink`, `entryPage` and `storybookEntry` are no longer exported: the dynamic route is the default export of `@chialab/vitepress-plugin-csf/paths`, and the links are the ones of the theme. The `/config` and `/markdown` exports are removed: the plugin of the site gives the blocks of the pages to the render of the markdown itself.
