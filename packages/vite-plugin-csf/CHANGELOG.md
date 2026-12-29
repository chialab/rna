# @chialab/vite-plugin-csf

## 0.6.4

### Patch Changes

- fa89c78: The `parameters.controls.include` and `parameters.controls.exclude` of a story choose its controls, as in Storybook: names, or a regular expression. Before, they were ignored. `@chialab/vite-plugin-csf` exports `filterControls(argTypes, args, parameters)` for the other viewers.
- Updated dependencies [fa89c78]
  - @chialab/cem-analyzer@0.2.4

## 0.6.3

### Patch Changes

- 8d23fca: A class can hide a member that it inherits: it declares it again with `@internal` or `@ignore`, for example `/** @internal */ declare autoFocus: boolean;`. The `superclass` of the class has a new `overrides` key in the manifest, with what changes for the inherited members by their name (`{ "autoFocus": { "privacy": "private" } }`), also in the classes that extend it. The inherited members stay as they are in the superclass: who shows them merges the overrides, with `mergeOverrides(declaration)` of `@chialab/cem-analyzer/helpers`. The docs and the controls of the stories do it, and leave out these members and their attributes.
  
  A member is declared again with `declare`, `override`, `@override` or `@inheritdoc`: the other internal members are not in the manifest, as before.
- 86c9d7b: A page can show the stories of more modules: `<Canvas>` has the id and the name of the stories of every stories module the page imports (`import * as Stories from './button.stories'`) among the `stories` of the config, not only of the one given to `<Meta of>`. In a VitePress site the others were "Unknown story: undefined".
- Updated dependencies [8d23fca]
- Updated dependencies [86c9d7b]
  - @chialab/cem-analyzer@0.2.3

## 0.6.2

### Patch Changes

- b8b55d7: The MDX docs support the custom containers of VitePress: `::: info`, `::: tip`, `::: warning`, `::: danger` and `::: details`, each with an optional title after the type, closed by a `:::` line. The content can follow the opening line directly or come after a blank line. `remarkDocs` turns each container into a new `Container` block, with `type` and `title` props, and also converts the code groups and the alerts inside it. In the markdown of `@chialab/vite-plugin-csf`, such as the READMEs, a container is written as a GitHub-flavored alert, with its title in bold: `info` becomes `NOTE`, `tip` becomes `TIP`, `warning` becomes `WARNING` and `danger` becomes `CAUTION`. A `details` container is written as a `<details>` element. On the VitePress site the container is kept as it is, so VitePress renders it. `Container` is also exported from `@chialab/vitepress-plugin-csf/blocks`.

## 0.6.1

### Patch Changes

- 0566f7c: The API of an element (`ArgTypes` and its markdown) now shows the attribute of a property next to its name when it differs from it, in square brackets like a CSS attribute selector (`maxLength [max-length]`; `open` stays `open`), instead of listing it again in the attributes section. The attributes section of `buildReferenceIndex` keeps only the attributes that no property is linked to, and it is left out when there are none. The attribute of a state is also written in square brackets (`loading [:loading]`) instead of parentheses, and the markdown names it after the name of the item instead of among its details (`attribute: …`).

## 0.6.0

### Minor Changes

- 25db1d5: **Breaking:** the `DesignToken` and `TokenGrid` blocks and their components are gone. Import them from `@chialab/vitepress-plugin-dtcg/blocks`, and register them with its theme. Their CSS classes are now `vp-dtcg-*` instead of `vp-csf-token-*`.

## 0.5.1

### Patch Changes

- 2198fd1: A build of the `markdown` environment bundles again the modules of the packages that the pages import dynamically, as it did before 0.5.0: it no longer leaves them to Node, imported by their absolute URL. A project that wants to leave some packages out of the bundle chooses them in the `build.rolldownOptions.external` option of the environment.

## 0.5.0

### Minor Changes

- 2420195: The index reads an MDX page only up to its first `<Meta />` on its own line. It used to build the whole tree of every page: now the lexer stops there, and reads the namespace imports and the attributes of `<Meta>` from its tokens. The index of the pages takes about a tenth of the time. A page without such a `<Meta />`, or with text before it, is still read whole.
  
  The namespace imports of a page must come before `<Meta>`. One after it, which the index would not read, is now an error when the page is compiled. The error names the import to move. `parseMdx` returns the namespace imports before `<Meta />` only. A syntax error after `<Meta />` is reported when the page is compiled, no longer by the index.

### Patch Changes

- 2420195: A build of the `markdown` environment no longer bundles the modules of the packages that the pages import dynamically (a worker, a renderer, the grammars of a language, that rendering to markdown does not load): like in dev, they are left to Node, imported by their absolute URL, but the packages of `noExternal`. The bundle is marked as ES modules (`package.json`), so Node does not look at the syntax of its files, and the module runner of the pages maps their stack traces itself (`sourcemapInterceptor: 'prepareStackTrace'`), without enabling the source maps of Node for every module. The markdown of the pages does not change; the build of the markdown of the Catalog site takes a third less time and memory.

## 0.4.1

### Patch Changes

- 7570c33: The markdown of the MDX pages is compiled with one MDX processor, set up once, instead of a new one for every page: the pages compile faster and their markdown does not change.

## 0.4.0

### Minor Changes

- 6a6b490: The new `preview` option of the Vite plugin is the module of the preview of the project (`definePreview`), and the project annotations when `project` is not set. The new `previewId` option is a specifier that resolves to it (`#stories/preview`), for stories that cannot import the preview by a path of their own package, as in a monorepo with one preview at its root: the project no longer needs a plugin of its own to resolve it.
  
  `renderPageVariants`, `renderPages` and `createPageRenderer` of `@chialab/vite-plugin-csf/markdown` take the new `configFile` and `config` options: the markdown environment then also has the plugins and the options of that Vite config, for example the aliases, the stories and the analysis of the elements of the project. `config` is the config as its config file exports it, and the root defaults to its own. Without them, they still run with no config file. A script renders other pages with the Vite config of the project this way, the READMEs of the packages for example, and writes them itself.
  
  The `api` of the plugin has the new `project` field: the module of the project annotations of `virtual:csf/project` (`project`, or `preview`), for the plugins that optimize its dependencies.
  
  The new `root` option is the folder of the globs of `stories` and `docs`, and of the modules of `project` and `preview`. It defaults to the Vite root, as before. Set it in a config that another config extends with a different root, like the one of a VitePress site, so that both find the same stories.
  
  The plugin also takes what its index is for the viewers, as top-level options: `order`, `tags`, `globalTypes` and `globalParams`. The plugin does not read them, and a viewer finds them in the `api`. A tag can also have the `type` of its badge, for the viewers that have kinds of badges (`TagOptions`).
  
  The `api` of the plugin also has `root()`, the folder of the globs, and `options`, the options as they were given.
  
  The plugin of `@chialab/vite-plugin-csf/markdown` no longer writes the markdown of the pages: its `outDir` option is removed. It only renders the pages, and its `api` gives their markdown, as before. Before, a build with `outDir` also wrote every page to `<outDir>/<name>.md`. Now a script or another plugin writes the markdown: for example, a script calls `renderPages` with the Vite config of the project and writes the READMEs of the packages.
- 6a6b490: The exports that nothing used are removed. `@chialab/vite-plugin-csf/config` no longer has `defineConfig`, the helper of a configuration file that the plugin no longer reads, nor `resolveConfig`. `@chialab/vite-plugin-csf/protocol` no longer has `sameGlobals`.
  
  `csfApiOf` of `@chialab/vite-plugin-csf/vite` takes the plugins of a config instead of the config, and finds the plugin also in nested lists: `csfApiOf(config.plugins)` works with a resolved config and with a config as it is written (`PluginOption`). `@chialab/vitepress-plugin-csf` finds the plugin with it.
  
  The main export of `@chialab/vitepress-plugin-csf` is the plugin of the site and the types of its options. `paths`, `resolveOptions`, `ROUTE`, `docsPlaceholder`, `entryLink`, `entryPage` and `storybookEntry` are no longer exported: the dynamic route is the default export of `@chialab/vitepress-plugin-csf/paths`, and the links are the ones of the theme. The `/config` and `/markdown` exports are removed: the plugin of the site gives the blocks of the pages to the render of the markdown itself.

## 0.3.0

### Minor Changes

- 38eae20: Support for the factories of CSF 4. `definePreview(annotations)` takes the project annotations (the adapter, the decorators, the tags…) and returns a preview whose `meta()` creates the meta of a stories module and whose `story()` creates its stories, which can start from each other with `extend()`: `const meta = preview.meta({ title: 'Interaction/Button', component: 'dna-button' }); export const Primary = meta.story({ args: { variant: 'primary' } });`. A story takes its annotations or just its `render` function; the `args`, `argTypes` and `parameters` of an extension are merged with the ones of the story it extends, the `decorators` and the `tags` are concatenated, and its name is not inherited. The new types are `Preview`, `PreviewMeta`, `PreviewStory`, `PreviewRenderFn` and `ComponentArgs`: the args of a meta are the properties of its `component` when the tag is declared in `HTMLElementTagNameMap`, or the ones of the type given to `preview.meta<TArgs>()`; `isPreview`, `isMeta` and `isStory` recognize the objects.
  
  A module has no default export in CSF 4: its stories are the exports created with `meta.story()` or `story.extend()`, and the other exports (helpers, data) are not stories, so there is no need to leave them out. The index of the stories and their sources read them without running them: the title, the `id` and the tags of the meta, and the name, the tags and the other static fields of each story, also through a constant; an extension starts from the static fields of the story it extends, and the one of a story imported from another module is not read. `includeStories`, `excludeStories` and `__namedExportsOrder` work as in CSF 3. The source of a story is its `render`, the function given to `meta.story(...)`, the annotations it was given when it has no `render`, or the `render` of the story it extends. A module that has both a default export and a meta created from a preview, or more than one such meta, is skipped by the index with a warning (`composeStories` throws): a module is CSF 3 or CSF 4, not both. `parseCsf` (`@chialab/vite-plugin-csf/vite`) has the new `format` field of the result, `'csf3'` or `'csf4'`.
  
  `composeStories` and `findStory` (and the new `metaOf` and `previewOf`, which read the meta and the preview of a module) compose the stories of CSF 4 with the annotations of the preview of their meta, and the stories of CSF 3 with the `project` they are given, as before. Both take the new `transformProject` option, which changes the project annotations every story is composed with, and `onImport` of `findStory` receives the module as a record: `metaOf(module)` is the meta of a stories module in both formats, and `composeFactoryStory(exportName, story)` composes a story created from a preview. The `project` option of the plugin can be the module of a preview: `virtual:csf/project` has its annotations. The markdown of the docs (`<Meta of>` and `<Canvas of>`) works with the stories of both formats.

## 0.2.1

### Patch Changes

- 01747eb: The API of an element has a States section, right after its properties: the properties reflected to an attribute that starts with `:` (`:loading`), as a state of DNA (`@state`) can be. Before, they were left out of the properties and of the attributes and shown nowhere. A state is listed by the name of its property, with its attribute when it is a different one: in markdown `- **loading** \`boolean\` (attribute: \`:loading\`, default: \`false\`) — The loading state.`, and in the table of the API of the VitePress theme next to its name. `buildReferenceIndex` (`@chialab/vite-plugin-csf/reference`) has the new `states` section.

## 0.2.0

### Minor Changes

- 4b1001e: New export `@chialab/vite-plugin-csf/adapters/dna`: the adapter of the stories of DNA, for the `adapter` of the project annotations, with `@chialab/dna` as an optional peer dependency. The default render of a story is its `component` with the args, a story can return a template of DNA, a string of HTML or a node, and its source is the markup of its template (`dnaSource`, a port of the source decorator of `@chialab/storybook-dna`): the properties equal to the default of their element are left out, the others are written as their attributes. `dnaAdapter` reads the properties of the elements from their classes; `createDnaAdapter({ manifest })` also reads them from the Custom Elements Manifest in the server (the markdown of the docs), for example with `loaded` of `virtual:custom-elements`. The `./adapters/*` export is the folder of the adapters of the renderers.

### Patch Changes

- 88352f0: The markdown of `<ArgTypes>` has one blank line between the heading of an element (`### Element: \`<x-foo>\``) and its description, as between the other blocks. Before, it had two.

## 0.1.0

### Minor Changes

- bb07a3a: New package: Component Story Format for any renderer. It has the types of the stories (`Meta`, `StoryObj`, extensible with `MetaExtensions` and `StoryExtensions`), their composition with the meta and the project annotations (`composeStory`, `composeStories`), the ids and the globals of Storybook, and a Vite plugin (`/vite`) that gives the pages the static index of the stories (`virtual:csf/index`, and `parseCsf` with the static fields of the meta and of the stories) and the project annotations (`virtual:csf/project`). How a story renders is the `adapter` of the project annotations. It also has the `withFetchMock` decorator (`/decorators`) and the `argTypes` and the reference of a Custom Elements Manifest (`/cem`, `/reference`).
- 2e1ea29: The markdown of a docs page writes the name of a story as a `####` heading before its source, like the tabs of a code group, instead of a `[name]` label after the language of the code block (` ```tsx [Primary] `), which only VitePress reads and which the other renderers of markdown show as text of the info string.
- 5cc0cd5: The `variants` option of `@chialab/vite-plugin-csf/markdown` renders every MDX page with other sets of blocks too, from the same build: a variant is a module of blocks like `components`, or `null` for the blocks of the package alone. `api.render(files, variant)` gives the markdown of a variant, and the new `renderPageVariants` the pages of every variant at once (`renderPages` still gives the ones of `components`). In dev, the blocks of `components` are found also when the dev server of Vite does not know the exports of their module.
- 3f1ebd1: `/markdown`: the MDX docs of CSF stories as static markdown (READMEs, a markdown copy of the docs). `@mdx-js/mdx` and `react` are optional peer dependencies, needed only by it. The pages are compiled with markdown blocks (`<Meta>`, `<Canvas>`, `<ArgTypes>`, code groups and alerts of VitePress, …) and rendered in Node by a `markdown` environment of Vite: in a build it is built with the client, in parallel, and the markdown of every page is written to `outDir` and given to the `api` of the plugin (`render(files)`); in dev a page is rendered only when the `api` asks for it. `<Canvas>` writes the source of a story with the adapter of the project annotations (`virtual:csf/project`), `<ArgTypes>` the API of an element from `virtual:custom-elements` of `@chialab/vite-plugin-cem`, when the config has these plugins. A project replaces or adds blocks with the `components` option (`/markdown/blocks` has the blocks and `storyOf`, `/markdown/render` how React elements become markdown).
- 2e1ea29: `createPageRenderer` of `@chialab/vite-plugin-csf/markdown` keeps a dev server of the markdown environment: its `render(input)` gives the pages of every variant, like `renderPageVariants`, but renders again only the modules whose files changed since the last render. In dev, the VitePress pages and their "Copy as Markdown" markdown come from one renderer of the site: a save no longer builds every page again, and asking the markdown of a page no longer starts a build.
- 2e1ea29: The stories and the MDX pages of a project have one index, `virtual:csf/index`, made from the new `stories` and `docs` options of the plugin, instead of a module for every glob imported with `?csf`. The index is built once and again only after a change of an MDX page or of a stories module, and the other plugins read it with the `api` of the plugin (`csfApiOf(config)?.index()`). `importers` imports the MDX pages too with `pages`, and `sources` has the source code of the stories only with `sources`: a build without it, like the one of a VitePress site, no longer emits a chunk of sources for every stories module. In the environments that render the pages on the server, `importers` and `sources` are empty. The `tree` of the index, `loadStory`, `mountStory`, `mountStoryOf`, the `route` option, `buildStoriesIndex`, `buildDocsIndex`, `buildIndexTree` and `createIndexWatcher` are removed: `buildIndex` indexes any globs in Node, and `findStory` loads a story with a given index. The VitePress plugin uses the index of the plugin instead of its own.
- 2e1ea29: `@chialab/vite-plugin-csf/toc` is the navigation of the stories that the viewers share: `buildToc` groups the entries in sections and components, the docs page first, in the configured `order` and without the entries with a hidden tag, or lists only the entries that a search scores, the best first; `compareTitles` compares two titles in that order. The sidebar and the footer of the VitePress pages use it instead of their own copy, with the same order as before.
- e6c81fb: The modules that the viewers of the stories share: `/config` (what a viewer shows: order and tags of the navigation, viewports, color vision simulations, globals, with `PREVIEW_DEFAULTS`, `resolveConfig` and `defineConfig`), `/protocol` (the `csf:*` messages between a page and the frame of a story, and the URL of the frame), `/preview` (`applyGlobals` and how the docs show a story) and `/elements` (the controls of the elements of `@chialab/vite-plugin-cem` for the composition of the stories).
- aeac443: The markdown of an MDX page changes its headings only when the page has a subtitle, a level 2 heading right after the title, without even an empty element between them (like the docs of Storybook): there, as before, the level 2 headings are bold text and the rest go up a level. Before, every page lost its level 2 headings, so a page with its sections at level 2 (a guide, for example) had no headings and no outline in VitePress. Now those sections stay level 2 headings.
- aeac443: The stories are shown by VitePress alone: the workbench and `@chialab/vite-plugin-csf-llms` are gone, and so are the unit tests of the stories. `@chialab/vite-plugin-csf` no longer exports `/tests` and `/tests/protocol` (the Vitest runner of the dev server and its messages), and `vitest` is no longer a peer dependency. `@chialab/vitepress-plugin-csf` has no `tests` option and no tests panel on the page of a story, and no longer depends on `vitest`. It exports `/blocks`, the blocks of the MDX pages (`Meta`, `Canvas`, `ArgTypes`, `LinkTo`, `DesignToken`, `TokenGrid`, …) and the types of the stories (`Meta`, `StoryObj`, …), for the projects that imported them from `@chialab/workbench/blocks`; it is also the default of the `blocks` option.

### Patch Changes

- 5cc0cd5: The index of the stories keeps the parsed MDX pages while their code does not change, as it already did for the stories modules: the plugins that build the index more than once (the dynamic route, the pages and the search of a VitePress site) no longer parse every page again.
- 5cc0cd5: In dev, the markdown of an MDX page that imports its blocks from an installed package (such as
  `@chialab/vitepress-plugin-csf/blocks`) failed: Vite left the import to Node, which loaded the blocks of the package instead of the
  markdown ones. The packages of `blocks` are now loaded by the markdown environment, as in a build.
- 5cc0cd5: The build of the markdown failed when a page imported a package with a native addon (a `.node` file, such as the canvas
  of `skia-canvas`), which cannot be bundled. Native addons are now left out of the bundle and required by their absolute
  path.
- 17fba0c: The `<Canvas>` of the markdown writes the source of a story without a `render` of its own: it renders the story with the `render` of its meta, or with the one of the adapter of the project, with the args of the project, of the meta and of the story, as when the story is composed. Before, such a story made the whole page fail.
- 72dfafb: The build of the markdown bundles every package with the pages, instead of importing the packages from `node_modules` by their paths: on Windows, Node did not import an absolute path (`C:/…`), and every page failed. The plugins of the markdown environment now apply to every package in a build; the `noExternal` option only matters in dev.
- 2e1ea29: The renderer of the pages in dev (`createPageRenderer`) no longer scans the HTML files of the project for the dependencies of the browser: it renders the pages in Node. Before, a page of the project that imports packages not installed at its root logged a failed dependency scan when the dev server started.
- aeac443: The markdown of a `<details>` element in an MDX page keeps only its tags and its `<summary>` as HTML: its content is now written as markdown between blank lines, as GitHub reads it, instead of raw HTML. Headings, lists and code blocks inside a disclosure are rendered like the rest of the page, with their syntax highlighting in VitePress. In the VitePress site, a disclosure of a docs page is framed, with the focus ring of VitePress on its summary. Its headings stay out of the outline of the page ("On this page"), as they are hidden while the disclosure is closed.
