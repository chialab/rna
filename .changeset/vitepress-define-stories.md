---
"@chialab/vitepress-plugin-csf": minor
---

The new `defineStories(options)` configures the stories of a project once, and gives everything that uses them: the plugins of the site (`plugins()`), its dynamic route (`paths()`), the links, the files of the pages of the stories and the render of the search (`links()`, `storyFiles()`, `searchRender()`), the markdown of other pages with the configuration of the site (`markdown(input)`, and `writeMarkdown({ input, outDir })`, which writes them in one build, for the READMEs of the packages) and a project of Vitest for the visual regression tests of the stories (`visualTests(options)`, with `@chialab/vitest-csf-visual-regression`, a new optional peer dependency). The config of the site, the scripts and the config of Vitest import the same object, instead of creating the plugins and passing the options around.

The new `preview` and `previewId` options are the module of the preview of the stories (`definePreview`) and the specifier the stories import it with (`#stories/preview`): the site, the markdown of the pages and the visual tests resolve it, and render the stories with it. `project` defaults to `preview`. The functions that take the options (`paths`, `entryLinks`, `storyFiles`, `searchRender`, `markdownOptions` and the default export) are unchanged.
