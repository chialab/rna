---
"@chialab/vite-plugin-csf": minor
---

The new `preview` option of the Vite plugin is the module of the preview of the project (`definePreview`), and the project annotations when `project` is not set. The new `previewId` option is a specifier that resolves to it (`#stories/preview`), for stories that cannot import the preview by a path of their own package, as in a monorepo with one preview at its root: the project no longer needs a plugin of its own to resolve it.

`renderPageVariants`, `renderPages` and `createPageRenderer` of `@chialab/vite-plugin-csf/markdown` take the new `configFile` and `config` options: the markdown environment then also has the plugins and the options of that Vite config, for example the aliases, the stories and the analysis of the elements of the project. `config` is the config as its config file exports it, and the root defaults to its own. Without them, they still run with no config file. A script renders other pages with the Vite config of the project this way, the READMEs of the packages for example, and writes them itself.

The `api` of the plugin has the new `project` field: the module of the project annotations of `virtual:csf/project` (`project`, or `preview`), for the plugins that optimize its dependencies.

The new `root` option is the folder of the globs of `stories` and `docs`, and of the modules of `project` and `preview`. It defaults to the Vite root, as before. Set it in a config that another config extends with a different root, like the one of a VitePress site, so that both find the same stories.

The plugin also takes what its index is for the viewers, as top-level options: `order`, `tags`, `globalTypes` and `globalParams`. The plugin does not read them, and a viewer finds them in the `api`. A tag can also have the `type` of its badge, for the viewers that have kinds of badges (`TagOptions`).

The `api` of the plugin also has `root()`, the folder of the globs, and `options`, the options as they were given.

The plugin of `@chialab/vite-plugin-csf/markdown` no longer writes the markdown of the pages: its `outDir` option is removed. It only renders the pages, and its `api` gives their markdown, as before. Before, a build with `outDir` also wrote every page to `<outDir>/<name>.md`. Now a script or another plugin writes the markdown: for example, a script calls `renderPages` with the Vite config of the project and writes the READMEs of the packages.
