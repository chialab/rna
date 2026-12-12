---
"@chialab/vitepress-plugin-csf": minor
---

The stories are configured once, in the Vite config of the project, by the plugin of `@chialab/vite-plugin-csf`: the globs, the preview, the order of the index, the tags and the globals. The analysis of the elements is the plugin of `@chialab/vite-plugin-cem`, also in the Vite config. The config of VitePress extends it and adds the plugin of this package.

The default export takes only what the site needs: `route`, `theme`, `tools`, `viewports`, `visions`, `blocks` and `markdown`. Before, it took all the options of the stories (`stories`, `docs`, `root`, `project`, `cem`, and `config` with the order, the tags, the globals and the tools), and created the plugins of the stories and of the analysis of the elements itself. Now it finds the plugin of `@chialab/vite-plugin-csf` in the Vite config and takes the stories, their index and their preview from it. The `config` option and the `SiteConfig` type are gone: the order, the tags and the globals are options of the plugin of `@chialab/vite-plugin-csf`, and the tools and the presets are options of the site. Set the `root` of both plugins in the Vite config: the root of the Vite of VitePress is its source folder.

`paths`, `entryLinks`, `storyFiles` and `searchRender` take the Vite config that has the stories and the options of the site (`paths(viteConfig, site)`) instead of the options of the stories. `resolveOptions(viteConfig, site)` gives the options of the site with the ones of the stories and the defaults. `defineConfig`, `markdownOptions` and the `PreviewOptions` type are removed: `renderPages` of `@chialab/vite-plugin-csf/markdown` renders the markdown of other pages, the READMEs for example, with the Vite config of the project (`config`).

The MDX pages of the site are rendered to markdown in Node with the Vite config of the root of the stories, as Vite finds it (`vite.config.ts`, `vite.config.js`, …). Before, they were rendered with no config file. Now the markdown environment has the plugins and the options of the project, the stories and the analysis of the elements included, without repeating them in `markdown.plugins`.
