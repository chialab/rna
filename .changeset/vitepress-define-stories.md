---
"@chialab/vitepress-plugin-csf": minor
---

The stories of a project can be configured once, in its Vite config, with the new `storiesPlugin(options)`. Its plugins are the stories and their index, the preview and the analysis of the elements. They hold the options, and the configs of VitePress and of Vitest have them by extending the Vite config. They are left out of the builds of a library (`build.lib`) and of the markdown environment, which has its own.

The new `storiesOf(config)` finds the stories in a Vite config that has these plugins. It returns an object with:

- `options`;
- `plugins()`: the plugins of `storiesPlugin`;
- `site({ theme })`: the plugins of the VitePress site only (the frame of the stories, the docs pages of the dynamic route, the theme), for a config of VitePress that extends the Vite config. It takes the stylesheet of the stories (`theme`), which only the site loads, so that it stays in the config of VitePress;
- `paths()`: the dynamic route;
- `links()`, `storyFiles()` and `searchRender()`;
- `markdown(input)`: the options of `@chialab/vite-plugin-csf/markdown` for other pages;
- `writeMarkdown({ input, outDir })`: writes the markdown of other MDX pages with the configuration of the site, in one build (for the READMEs of the packages).

`defineStories(options)` returns the same object from the options.

New options:

- `preview`: the module of the preview of the stories (`definePreview`). `project` defaults to it.
- `previewId`: the specifier the stories import the preview with (`#stories/preview`).

The MDX pages are rendered to markdown in Node (the docs pages of the site and `writeMarkdown`) with the Vite config of the `root`, as Vite finds it (`vite.config.ts`, `vite.config.js`, …). Before, they were rendered with no config file. Now the markdown environment has the plugins and the options of the project, without repeating them in `markdown.plugins`. A root without a Vite config renders the pages as before.

The functions that take the options (`paths`, `entryLinks`, `storyFiles`, `searchRender`, `markdownOptions`) and the default export (all the plugins of the site) are unchanged.
