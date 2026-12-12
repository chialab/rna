---
"@chialab/vite-plugin-csf": minor
---

The new `preview` option of the Vite plugin is the module of the preview of the project (`definePreview`), and the project annotations when `project` is not set. The new `previewId` option is a specifier that resolves to it (`#stories/preview`), for stories that cannot import the preview by a path of their own package, as in a monorepo with one preview at its root: the project no longer needs a plugin of its own to resolve it.

`renderPageVariants`, `renderPages` and `createPageRenderer` of `@chialab/vite-plugin-csf/markdown` take the new `configFile` option: the markdown environment then also has the plugins and the options of that Vite config, for example the aliases and the plugins of the project. Without it, they still run with no config file.

The `api` of the plugin has the new `project` field: the module of the project annotations of `virtual:csf/project` (`project`, or `preview`), for the plugins that optimize its dependencies.
