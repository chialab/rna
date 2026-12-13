# @chialab/vite-plugin-cem

## 0.4.0

### Minor Changes

- 2420195: The api of `cemPlugin` has `use(other)`: an instance of the plugin uses the analysis of another one, with the same root and `sources`, instead of analyzing the sources again. In a build of a site, `vitepress-plugin-csf` builds the markdown of the docs pages with the Vite config of their root, which had its own instance of the plugin and analyzed the elements a second time: it now uses the analysis of the site. The markdown and the site do not change.

### Patch Changes

- 2420195: The hooks that resolve and load the modules of the elements (`virtual:custom-elements`) declare a filter of their ids, and with `sources` the analysis declares that it skips the modules of `node_modules`: the bundler no longer calls the plugin for every other import and module, which makes the builds faster. The modules and the analysis do not change.

## 0.3.0

### Minor Changes

- 6a6b490: The new `root` option is the folder of the globs of `sources`. Before, they were always relative to the Vite root, and they still are by default. Set it in a config that another config extends with a different root, like the one of a VitePress site, so that both analyze the same sources.

### Patch Changes

- 841519c: The manifest of a build without `sources` is the same at every build. Before, the files of a module came in the order of the transforms of the build, which changes from a build to another, and the analyzer read the first one as the entrypoint of the module. A module with more files, or a library with more entries, got the exports of a random file, and declarations with the same name could swap their names (`library` and `library1`). Now the files of a module are analyzed like the `sources`: the ones that match `entrypoint` first, then the others in the order of their paths. The `entrypoint` option applies to the builds too.
- Updated dependencies [841519c]
  - @chialab/cem-analyzer@0.2.1

## 0.2.0

### Minor Changes

- 135561d: The plugin can analyze the sources on demand, in dev and in builds. Before, it only ran in builds and analyzed the files of the bundle. With the new `sources` option (globs of the source files), it analyzes one module at a time and once for all the environments, discards the analysis when a source changes in dev, and gives the manifest to other plugins through its `api` (`manifest()`) and to the pages one element at a time: `virtual:custom-elements` exports the tag names (`keys`) and `load(tag)`, which imports the manifest of an element (its module, with its declaration and definition only). The types of the modules are in `@chialab/vite-plugin-cem/client`. `entrypoint`, `filter` and `tagNames` tune the analysis of the sources, and `fileName: false` emits no manifest file. Without `sources`, the plugin works as before.
- aeac443: With `sources`, `virtual:custom-elements` exports `loaded(tag)`: the manifest of an element already loaded, at once, without awaiting `load`. `load` keeps the manifests it loads for `loaded`. In the server environments (for example the markdown of the docs), a module that defines elements of the sources, or imports a module of the sources, also imports the manifests of the elements of those modules, so `loaded` gives the manifest of every element whose module the page imported. The importers load them too, because a build may leave out a module of elements imported only for the definitions of its elements. The browser is unchanged: it loads a manifest only when it asks for it.

### Patch Changes

- Updated dependencies [f931d4b]
- Updated dependencies [d5f29ff]
  - @chialab/cem-analyzer@0.2.0

## 0.1.4

### Patch Changes

- 52e9718: Improve plugin transform filter.
- aacb3f7: Widen the optional `rolldown` peer dependency range from the `^1.0.0-rc.0` pre-release to `^1.0.0`, now that rolldown has a stable 1.x release. `@chialab/vite-plugin-cem` and `@chialab/vite-plugin-isolated-decl` also gained a missing `vite` peer dependency declaration (`^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0`), matching the `vite` APIs they already use.
- Updated dependencies [68bf122]
  - @chialab/cem-analyzer@0.1.8

## 0.1.3

### Patch Changes

- c76cbcb: Customize README entries and plugins.
- Updated dependencies [5f39e93]
  - @chialab/cem-analyzer@0.1.6

## 0.1.2

### Patch Changes

- f00d61c: Fix rolldown parsing.

## 0.1.1

### Patch Changes

- 8085726: Use `rolldown` if available with Vite 8.

## 0.1.0

### Minor Changes

- 0721b6a: First release.

### Patch Changes

- Updated dependencies [46f9803]
- Updated dependencies [048082c]
  - @chialab/cem-analyzer@0.1.2
