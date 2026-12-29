# @chialab/vitepress-plugin-csf

## 0.4.10

### Patch Changes

- fa89c78: The `parameters.controls.include` and `parameters.controls.exclude` of a story choose its controls, as in Storybook: names, or a regular expression. Before, they were ignored. `@chialab/vite-plugin-csf` exports `filterControls(argTypes, args, parameters)` for the other viewers.
- fa89c78: The API tables (`<ArgTypes>`) render the inline markdown of the descriptions (code, strong, emphasis, links) with `markdown-it`, the parser of VitePress, loaded with the API. Before, once the API was loaded, the backticks and the asterisks were shown as text. The HTML in the descriptions is still text.
- Updated dependencies [fa89c78]
  - @chialab/vite-plugin-csf@0.6.4

## 0.4.9

### Patch Changes

- 74162fa: The line height of the text in the frame of a story is relative to its font size (`1.5`) instead of fixed (`24px`). The text with the default size of 16px looks the same, but the elements with another font size no longer inherit 24px: the lines of a large title that wraps do not overlap. Its font size is `1rem` instead of `16px`, so it follows the font size set in the browser or on the root element by the theme of the project.

## 0.4.8

### Patch Changes

- 87ba668: The side panel of a story page scrolls on its own: its controls, source and accessibility report no longer make the page taller than the story.

## 0.4.7

### Patch Changes

- b8b55d7: The MDX docs support the custom containers of VitePress: `::: info`, `::: tip`, `::: warning`, `::: danger` and `::: details`, each with an optional title after the type, closed by a `:::` line. The content can follow the opening line directly or come after a blank line. `remarkDocs` turns each container into a new `Container` block, with `type` and `title` props, and also converts the code groups and the alerts inside it. In the markdown of `@chialab/vite-plugin-csf`, such as the READMEs, a container is written as a GitHub-flavored alert, with its title in bold: `info` becomes `NOTE`, `tip` becomes `TIP`, `warning` becomes `WARNING` and `danger` becomes `CAUTION`. A `details` container is written as a `<details>` element. On the VitePress site the container is kept as it is, so VitePress renders it. `Container` is also exported from `@chialab/vitepress-plugin-csf/blocks`.
- b8b55d7: The sidebar of the site, the `aside` with the navigation of the pages, now has `overscroll-behavior: auto` instead of the `contain` of the default theme of VitePress. When a scroll reaches the end of the sidebar, it goes on to the page, as everywhere else in the site. Its scrollbar is now thin, colored like the dividers, on a transparent track.
- Updated dependencies [b8b55d7]
  - @chialab/vite-plugin-csf@0.6.2

## 0.4.6

### Patch Changes

- ff38986: The stories of the docs pages grow to their height when they are rendered, instead of jumping to it. While a story loads, its canvas keeps the height of the loader and clips the story. It then grows to the height of the story with a transition, in the browsers that can interpolate `height: auto`, and only after the transition do the floating panels of the story exit the canvas again. Browsers without that support, and users who prefer reduced motion, get the height at once. A framed story now posts its height before it reports that it has rendered, so the canvas grows straight to the final height.
- ff38986: The loader of a story runs around the edge of its box at the same speed along the whole edge. It was a conic gradient that turned around the center: on a wide box the light sped up along the long sides and slowed down at the corners, as if it had an easing. It is now a dash on the stroke of a rectangle whose length is normalized to 100, moved with a linear animation, and its trail fades smoothly. On the page of a story whose frame fills the stage, the light is drawn just inside the edge of the frame, so that the stage no longer clips it. With reduced motion the whole edge pulses, and in forced colors it uses `Highlight`.

## 0.4.5

### Patch Changes

- 853c8e4: Let the floating panels of a story exit its canvas in the docs pages. Before, the canvas clipped its content, so a panel opened near the bottom of a story (for example the options of an autocomplete) was cut off or had no room to open. Now the canvas does not clip its content, and it is positioned only while it shows the loader.

## 0.4.4

### Patch Changes

- 52f9d0e: Show a loading state on the canvas of the stories. Before, the frame of the story page and the canvas of a story in a docs page were blank until the story was rendered. Now a light of the brand color runs around the edge of the frame until the story reports that it is rendered, and the canvas is marked with `aria-busy` meanwhile. With reduced motion the ring pulses instead of running, and in forced colors it uses the `Highlight` color. The iframe of the story page is now inside a `vp-csf-frame` element that takes its size: the `iframe.vp-csf-frame` selector becomes `.vp-csf-frame > iframe`.

## 0.4.3

### Patch Changes

- 1893f01: On small screens (below 960px) the page of a story now fills the screen under the bars of the site, with the panel of the tools fixed at the bottom (40% of the height) and the story above it. The story and the panel scroll each on their own, and when the panel is closed the story takes all the height. Before, the panel was under the story and the whole page scrolled, so the controls were out of sight while looking at the story.

## 0.4.2

### Patch Changes

- 0566f7c: The API of an element (`ArgTypes` and its markdown) now shows the attribute of a property next to its name when it differs from it, in square brackets like a CSS attribute selector (`maxLength [max-length]`; `open` stays `open`), instead of listing it again in the attributes section. The attributes section of `buildReferenceIndex` keeps only the attributes that no property is linked to, and it is left out when there are none. The attribute of a state is also written in square brackets (`loading [:loading]`) instead of parentheses, and the markdown names it after the name of the item instead of among its details (`attribute: …`).
- Updated dependencies [0566f7c]
  - @chialab/vite-plugin-csf@0.6.1

## 0.4.1

### Patch Changes

- 750f9d1: The tables of the API of the elements (attributes, properties, events, slots and CSS custom properties) now scroll horizontally in a wrapper, which is focusable and labeled with the title of the section, instead of being wider than the page on small screens. Before, the page itself scrolled horizontally on mobile. The tables keep their native table layout and their columns have a minimum width, so the descriptions stay readable.

## 0.4.0

### Minor Changes

- 25db1d5: **Breaking:** the `DesignToken` and `TokenGrid` blocks and their components are gone. Import them from `@chialab/vitepress-plugin-dtcg/blocks`, and register them with its theme. Their CSS classes are now `vp-dtcg-*` instead of `vp-csf-token-*`.

### Patch Changes

- Updated dependencies [25db1d5]
  - @chialab/vite-plugin-csf@0.6.0

## 0.3.2

### Patch Changes

- 2420195: The api of `cemPlugin` has `use(other)`: an instance of the plugin uses the analysis of another one, with the same root and `sources`, instead of analyzing the sources again. In a build of a site, `vitepress-plugin-csf` builds the markdown of the docs pages with the Vite config of their root, which had its own instance of the plugin and analyzed the elements a second time: it now uses the analysis of the site. The markdown and the site do not change.
- Updated dependencies [2420195]
- Updated dependencies [2420195]
- Updated dependencies [2420195]
- Updated dependencies [2420195]
  - @chialab/vite-plugin-cem@0.4.0
  - @chialab/vite-plugin-csf@0.5.0

## 0.3.1

### Patch Changes

- 7570c33: The styles of the frame of the stories read the information of a module of the bundle once: before, a module imported by many others was looked up again for each of them. The build is faster and the styles do not change.
- Updated dependencies [7570c33]
  - @chialab/vite-plugin-csf@0.4.1

## 0.3.0

### Minor Changes

- 6a6b490: The exports that nothing used are removed. `@chialab/vite-plugin-csf/config` no longer has `defineConfig`, the helper of a configuration file that the plugin no longer reads, nor `resolveConfig`. `@chialab/vite-plugin-csf/protocol` no longer has `sameGlobals`.
  
  `csfApiOf` of `@chialab/vite-plugin-csf/vite` takes the plugins of a config instead of the config, and finds the plugin also in nested lists: `csfApiOf(config.plugins)` works with a resolved config and with a config as it is written (`PluginOption`). `@chialab/vitepress-plugin-csf` finds the plugin with it.
  
  The main export of `@chialab/vitepress-plugin-csf` is the plugin of the site and the types of its options. `paths`, `resolveOptions`, `ROUTE`, `docsPlaceholder`, `entryLink`, `entryPage` and `storybookEntry` are no longer exported: the dynamic route is the default export of `@chialab/vitepress-plugin-csf/paths`, and the links are the ones of the theme. The `/config` and `/markdown` exports are removed: the plugin of the site gives the blocks of the pages to the render of the markdown itself.
- 6a6b490: The stories are configured once, in the Vite config of the project, by the plugin of `@chialab/vite-plugin-csf`: the globs, the preview, the order of the index, the tags and the globals. The analysis of the elements is the plugin of `@chialab/vite-plugin-cem`, also in the Vite config. The config of VitePress extends it and adds the plugin of this package.
  
  The default export takes only what the site needs: `route`, `theme`, `tools`, `viewports`, `visions`, `blocks` and `markdown`. Before, it took all the options of the stories (`stories`, `docs`, `root`, `project`, `cem`, and `config` with the order, the tags, the globals and the tools), and created the plugins of the stories and of the analysis of the elements itself. Now it finds the plugin of `@chialab/vite-plugin-csf` in the Vite config and takes the stories, their index and their preview from it. The `config` option and the `SiteConfig` type are gone: the order, the tags and the globals are options of the plugin of `@chialab/vite-plugin-csf`, and the tools and the presets are options of the site. Set the `root` of both plugins in the Vite config: the root of the Vite of VitePress is its source folder.
  
  The dynamic route reads the stories from the Vite config that has them, instead of the options of the stories. `defineConfig`, `markdownOptions` and the `PreviewOptions` type are removed: `renderPages` of `@chialab/vite-plugin-csf/markdown` renders the markdown of other pages, the READMEs for example, with the Vite config of the project (`config`).
  
  The MDX pages of the site are rendered to markdown in Node with the Vite config of the root of the stories, as Vite finds it (`vite.config.ts`, `vite.config.js`, …). Before, they were rendered with no config file. Now the markdown environment has the plugins and the options of the project, the stories and the analysis of the elements included, without repeating them in `markdown.plugins`.
- 6a6b490: The local search of VitePress indexes the pages of the stories and of the docs with nothing to configure. Before, the config of the site gave the search the render of those pages: `themeConfig.search.options._render: searchRender(viteConfig, site)`. Now the dynamic route (`paths`) gives it to the search when the provider is `local`. A `_render` of the config of the site is kept, and renders the other pages. `searchRender` is no longer exported.
  
  `entryLinks` is removed. It gave the links of all the entries by their id, to rewrite the links of a site, such as the links of Storybook, which the theme now opens on the page of their entry.
  
  `storyFiles` is removed. It gave the files of the pages of the stories, for `ignoreFiles` of `vitepress-plugin-llms`. A glob of the pages of the route that are not an index leaves them out (`components/**/!(index).md` for the route `/components/`). `vitepress-plugin-llms` matches it again with the markdown it writes, where the docs page of a component is `<title>.md`, so the same glob, negated, goes in `ignoreFilesPerOutput` for every output: the guide has the config.
- 6a6b490: The dynamic route of the pages needs no config of its own. The new default export of `@chialab/vitepress-plugin-csf/paths` is the route: `export { default } from '@chialab/vitepress-plugin-csf/paths'` in the `[id].paths.ts` file of the route. Before, the file gave `paths` the Vite config of the stories and the options of the site (`paths(viteConfig, site)`), so a site shared its options between its config and the route. Now the route reads them from the config of the site that VitePress is resolving, as `createContentLoader` of VitePress does: the Vite config of the site, with its plugin of `@chialab/vite-plugin-csf`, and the options of the plugin of the site. A server that restarts resolves its config again, and the route reads it again.
- 6a6b490: The theme opens the links of Storybook on the page of their entry. These are links like `?path=/docs/<id>` for a docs page and `?path=/story/<id>` for a story. This covers the links of the docs written for Storybook, and the URLs of a site that was a Storybook before, on any of its pages. Before, a site had to rewrite those links itself, for example with a rule of markdown-it and `entryLinks`. A URL of Storybook that opens the site is replaced in the history by the URL of the page.

### Patch Changes

- Updated dependencies [841519c]
- Updated dependencies [6a6b490]
- Updated dependencies [6a6b490]
- Updated dependencies [6a6b490]
  - @chialab/vite-plugin-cem@0.3.0
  - @chialab/vite-plugin-csf@0.4.0

## 0.2.0

### Minor Changes

- 38eae20: The site renders the stories of CSF 4 (`definePreview`, `meta.story()`, `story.extend()` of `@chialab/vite-plugin-csf`): the frame and the docs compose each story with the annotations of the preview it was created from, and the stories of CSF 3 with the `project` of the plugin, as before. In both cases the site adds the controls of the element and its own decorators on top, and the source shown for a story is made by the adapter of the preview of that story. `@chialab/vitepress-plugin-csf/blocks` exports `definePreview` and the types `Preview`, `PreviewMeta` and `PreviewStory`, so a project can write its previews and stories importing from one module.

### Patch Changes

- Updated dependencies [38eae20]
  - @chialab/vite-plugin-csf@0.3.0

## 0.1.2

### Patch Changes

- 01747eb: The API of an element has a States section, right after its properties: the properties reflected to an attribute that starts with `:` (`:loading`), as a state of DNA (`@state`) can be. Before, they were left out of the properties and of the attributes and shown nowhere. A state is listed by the name of its property, with its attribute when it is a different one: in markdown `- **loading** \`boolean\` (attribute: \`:loading\`, default: \`false\`) — The loading state.`, and in the table of the API of the VitePress theme next to its name. `buildReferenceIndex` (`@chialab/vite-plugin-csf/reference`) has the new `states` section.
- Updated dependencies [01747eb]
  - @chialab/vite-plugin-csf@0.2.1

## 0.1.1

### Patch Changes

- Updated dependencies [4b1001e]
- Updated dependencies [88352f0]
  - @chialab/vite-plugin-csf@0.2.0

## 0.1.0

### Minor Changes

- aeac443: The stories are shown by VitePress alone: the workbench and `@chialab/vite-plugin-csf-llms` are gone, and so are the unit tests of the stories. `@chialab/vite-plugin-csf` no longer exports `/tests` and `/tests/protocol` (the Vitest runner of the dev server and its messages), and `vitest` is no longer a peer dependency. `@chialab/vitepress-plugin-csf` has no `tests` option and no tests panel on the page of a story, and no longer depends on `vitest`. It exports `/blocks`, the blocks of the MDX pages (`Meta`, `Canvas`, `ArgTypes`, `LinkTo`, `DesignToken`, `TokenGrid`, …) and the types of the stories (`Meta`, `StoryObj`, …), for the projects that imported them from `@chialab/workbench/blocks`; it is also the default of the `blocks` option.
- 2e1ea29: The markdown for the machines is left to `vitepress-plugin-llms`. Before, the plugin built the plain markdown of every docs page (`docs/<id>.md`) with a render of its own, and the theme showed a "Copy as Markdown" button. Now the docs pages give their content for the machines to `vitepress-plugin-llms` (the name and the source of every story in `<llm-only>`, which the site leaves out), which writes `llms.txt`, `llms-full.txt` and the markdown of every page, and gives the pages its "Copy page" button: add it after the plugins of the stories. Without it, the pages leave that content out. The `docs/<id>.md` files and the "Copy as Markdown" button are gone, and a build renders the docs pages once instead of twice. The search of a build indexes the pages of the site with the sources of the stories.
- e6c81fb: New package: the CSF stories and the MDX docs of web components as pages of a VitePress site, with its default theme. Its default export is the plugins of the site (`vite.plugins`), `paths` the dynamic route of the pages, `/theme` the theme, `/blocks` the blocks of the MDX pages and the types of the stories: a page for every story (the story in a frame with viewports and color vision simulations, the globals, the controls, the source rendered with the args and an axe check) and for every MDX page (the stories live, the API of the elements, a "Copy as Markdown" button), and the sidebar with the badges of the tags. The `markdown` option gives the rendering of the MDX pages the Vite plugins and the bundled packages that their modules need, and the negations of the globs of `cem.sources` (`!**/*.test.ts`) keep working. The theme and the modules of the stories are bundled in the render of the pages, also when the package is installed and not linked: they import virtual modules. The pages are rendered with the sidebar of their section only (the whole sidebar is shown in the browser), the render of the pages leaves out the modules of the stories, and the pages of the site and the plain markdown of the docs pages (`docs/<id>.md`) come from one build of the MDX pages. A section of the sidebar with a single page of the same name is shown as that page. In a build, the frame of the stories has the CSS that their modules import, without the styles of VitePress, and the theme wins over the defaults of the frame. The footer of a docs page links the previous and the next component, instead of the stories of the page. The dev server scans the project annotations for the dependencies to optimize: their imports (`@chialab/vite-plugin-csf/decorators`) no longer make it optimize them again and reload the page. `searchRender` indexes the docs pages (with the sources of the stories and the API of the elements) and the stories for the local search of VitePress (`search.options._render`), which does not read the pages of a dynamic route. With the dark theme the frame of the stories has the `dark` class, as the site, so the themes that follow the variables of VitePress work in the frame too.
- 5cc0cd5: The HTML of the docs pages now has the source of the stories and the API of the elements, from the markdown of the
  pages, for the clients without JavaScript and the crawlers. Before, the API was loaded only in the browser and the
  source was not shown. Every story of a docs page now shows its source under it, folded ("Code"); `<ArgTypes>` shows the
  API in markdown until it loads its own, with its headings as bold text so that they stay out of the outline.
- 2e1ea29: The pages of the entries have paths instead of the hash of the address. The pages of a component are in a folder of their own, inside a folder for every section of its title, named as the ids name the titles. For `Forms/Button`:
  - its docs page is `<route>forms/button/` (an `index.md`);
  - every story has a page of its own, `<route>forms/button/<name>` (`/components/forms/button/primary`), titled with its component and its name. The name is the one of the id of the story.
  
  The args of the controls stay in the query of the address. Before, the stories were shown in one page, `/components/story#<id>`, and the docs pages were `/components/<id>`: update the links that point to them.
  
  The sidebar of a folder opens its component, for its docs page and for its stories. The links of the sidebar, of the footer of the docs pages, of `<LinkTo>` and of the stories of the docs pages go to the new pages. New exports:
  - `entryLink(route, entry)` gives the link of an entry;
  - `entryLinks(options)` gives the links of all the entries by their id, to rewrite the links of a site.
  
  `searchRender` indexes every story as its page. `vitepress-plugin-llms` writes the markdown of the docs page of a component as `<route>forms/button.md`, and the dev server serves it there. Leave the pages of the stories out of it with `ignoreFiles: storyFiles(options)`, the files of the pages of the stories. `<StoryPage>` without `of` shows the story of the page of the dynamic route (its `entry` parameter).
- 2e1ea29: The tools of the preview of a story can be configured: `config.tools` sets them by id (`viewport`, `vision` and the ids of the globals), all shown by default, and a tool set to `false` is not shown. A global without its tool has its default value: `{ theme: false }` leaves the theme of the stories to the appearance toggle of VitePress. The side panel of the page of the stories also collapses, with the "Tools" toggle of its header, and the story takes its space, also on small screens: the state is kept for every page.

### Patch Changes

- 2e1ea29: `createPageRenderer` of `@chialab/vite-plugin-csf/markdown` keeps a dev server of the markdown environment: its `render(input)` gives the pages of every variant, like `renderPageVariants`, but renders again only the modules whose files changed since the last render. In dev, the VitePress pages and their "Copy as Markdown" markdown come from one renderer of the site: a save no longer builds every page again, and asking the markdown of a page no longer starts a build.
- 2e1ea29: The stories and the MDX pages of a project have one index, `virtual:csf/index`, made from the new `stories` and `docs` options of the plugin, instead of a module for every glob imported with `?csf`. The index is built once and again only after a change of an MDX page or of a stories module, and the other plugins read it with the `api` of the plugin (`csfApiOf(config)?.index()`). `importers` imports the MDX pages too with `pages`, and `sources` has the source code of the stories only with `sources`: a build without it, like the one of a VitePress site, no longer emits a chunk of sources for every stories module. In the environments that render the pages on the server, `importers` and `sources` are empty. The `tree` of the index, `loadStory`, `mountStory`, `mountStoryOf`, the `route` option, `buildStoriesIndex`, `buildDocsIndex`, `buildIndexTree` and `createIndexWatcher` are removed: `buildIndex` indexes any globs in Node, and `findStory` loads a story with a given index. The VitePress plugin uses the index of the plugin instead of its own.
- 2e1ea29: `@chialab/vite-plugin-csf/toc` is the navigation of the stories that the viewers share: `buildToc` groups the entries in sections and components, the docs page first, in the configured `order` and without the entries with a hidden tag, or lists only the entries that a search scores, the best first; `compareTitles` compares two titles in that order. The sidebar and the footer of the VitePress pages use it instead of their own copy, with the same order as before.
- aeac443: The markdown of a `<details>` element in an MDX page keeps only its tags and its `<summary>` as HTML: its content is now written as markdown between blank lines, as GitHub reads it, instead of raw HTML. Headings, lists and code blocks inside a disclosure are rendered like the rest of the page, with their syntax highlighting in VitePress. In the VitePress site, a disclosure of a docs page is framed, with the focus ring of VitePress on its summary. Its headings stay out of the outline of the page ("On this page"), as they are hidden while the disclosure is closed.
- aeac443: The markdown of an MDX page changes its headings only when the page has a subtitle, a level 2 heading right after the title, without even an empty element between them (like the docs of Storybook): there, as before, the level 2 headings are bold text and the rest go up a level. Before, every page lost its level 2 headings, so a page with its sections at level 2 (a guide, for example) had no headings and no outline in VitePress. Now those sections stay level 2 headings.
- 2e1ea29: In the dev server, the markdown of a docs page (`/components/<section>/<component>.md`) is served when it is asked, rendered with its content for the machines and without the components of the theme (`machineMarkdown`): the "Copy page" button of `vitepress-plugin-llms`, whose markdown is written only by a build, copied the HTML of the page and its "View as Markdown" link answered 404.
- 2e1ea29: The local search of the dev server finds the docs pages again. `searchRender` indexed them with the render of every docs page, which kept the index waiting for seconds and dropped every docs page from it when the render failed. In the dev server it now indexes their MDX source, without its imports, exports and blocks (`sourceMarkdown`): the index is ready in a couple of seconds. The build still indexes the rendered pages, with the sources of the stories and the API of the elements.
- 2e1ea29: The docs pages are rendered when they are needed. In the dev server, a docs page is rendered when it is opened, instead of rendering every page before the server starts: the server starts in about 2 seconds instead of 7 on a site of a hundred pages. In a build, the render of the pages starts with the dynamic route and goes on while VitePress bundles the site, and the server bundle no longer renders them again. The markdown of the pages and the site now share one analysis of the elements. The pages of the dynamic route need the plugins of the site, which fill them. In the dev server, the assets that the markdown of a page links from the root of the project (`import cover from './cover.webp?url'`) are now found.
- 2e1ea29: The frame of the stories has the fonts, the variables and the text of the default theme of VitePress, as its pages: the stories rendered in a frame (the story pages and the stories with `parameters.docs.story.inline: false`) no longer use the system font and fixed colors. A theme of the project still wins over them, and the theme no longer needs to import the variables of VitePress for the frame.
- aeac443: The styles of the docs of VitePress (tables, lists, links, headings, …) no longer apply to the stories rendered in a docs page: the plugin adds the `postcssIsolateStyles` plugin of VitePress to the PostCSS options of the site, which the `vp-raw` class of the stories needs. A project with a PostCSS config of its own adds it there.
- aeac443: The `Layout` of the theme now passes its slots to the layout of the default theme of VitePress. Before, a site that rendered it with slots (`h(theme.Layout, null, { 'layout-bottom': () => h(Footer) })`) lost them; now the layout slots of VitePress (`layout-bottom`, `doc-before`, `nav-bar-content-after`, …) extend the layout, for example with a footer of the site.
- 2e1ea29: The stories of the docs pages no longer show their source folded under them ("Code"), and the HTML of the pages no longer has it: the page of a story shows its source, with the args, and the plain markdown of the docs page ("Copy as Markdown", `docs/<id>.md`) keeps it.
- 2e1ea29: The local search of a build indexes the pages of the stories faster. Before, `searchRender` rendered every docs page
  twice, once for the client bundle and once for the server bundle, and highlighted every code block with Shiki, only for
  the search to read its text. Now a page is rendered once per build, and its code blocks are indexed as plain text: the
  words in the index are the same.
- 2e1ea29: The local search of the dev server no longer shows the results of an old index. VitePress loads its index as `@localSearchIndex<locale>?v=<n>`, which Vite serves as a versioned dependency, cached by the browser for a year, and `n` starts again from 1 with every dev server: the browser kept the index of the first server it saw, and found nothing that was added after it. The dev server now serves the index without caching it.
- aeac443: The header of the story page has two buttons of VitePress (`VPButton`), with an icon only and their labels in `aria-label`:
  
  - "Open in a new tab", which links to the preview of the story and was in the "Preview" section of the panel;
  - the "Tools" toggle after it, `alt` while the tools are hidden and `brand` while they are shown.
  
  Before, the toggle was a button with a text label and styles of its own that imitated `VPButton`.
- Updated dependencies [135561d]
- Updated dependencies [aeac443]
- Updated dependencies [bb07a3a]
- Updated dependencies [5cc0cd5]
- Updated dependencies [5cc0cd5]
- Updated dependencies [5cc0cd5]
- Updated dependencies [17fba0c]
- Updated dependencies [2e1ea29]
- Updated dependencies [5cc0cd5]
- Updated dependencies [72dfafb]
- Updated dependencies [3f1ebd1]
- Updated dependencies [2e1ea29]
- Updated dependencies [2e1ea29]
- Updated dependencies [2e1ea29]
- Updated dependencies [2e1ea29]
- Updated dependencies [e6c81fb]
- Updated dependencies [aeac443]
- Updated dependencies [aeac443]
- Updated dependencies [aeac443]
  - @chialab/vite-plugin-cem@0.2.0
  - @chialab/vite-plugin-csf@0.1.0
