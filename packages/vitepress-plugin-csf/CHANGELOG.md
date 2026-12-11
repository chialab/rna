# @chialab/vitepress-plugin-csf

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
