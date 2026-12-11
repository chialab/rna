# vitepress-plugin-csf

The [CSF](https://storybook.js.org/docs/api/csf) stories and the MDX docs of web components as pages of a [VitePress](https://vitepress.dev/) site, with its default theme. The shared parts come from [`vite-plugin-csf`](./vite-plugin-csf.md#viewers), the package has the theme (Vue components and styles) and the plugin that wires them to the site.

- A page for every story (`/components/<section>/<component>/<name>`): the story in a frame, sized by a viewport and filtered by a color vision, and a side panel with the globals, the controls (the args are in the query of the address), the source rendered with the args (in a code block of VitePress, highlighted in the browser with [Shiki](https://shiki.style) and the default themes of VitePress) and an [axe](https://github.com/dequelabs/axe-core) check.
- A page for every MDX page, rendered to markdown with [`vite-plugin-csf/markdown`](./vite-plugin-csf.md#markdown): the stories are live, the API of the elements comes from [`vite-plugin-cem`](./vite-plugin-cem.md). In a build, the pages come from one build of the MDX pages, which runs while VitePress bundles the site; in the dev server, a page is rendered when it is opened, and rendered again only in the modules that changed.
- The sidebar: sections, components and their entries, with the badges of the tags and the configured order. A section with a single page of the same name (`Home`) is that page. The footer of a docs page links the docs of the previous and of the next component, not the stories of the page: a page sets its own with `prev` and `next` in its front matter. The pages are built with the section of their component only, and the browser then shows the whole sidebar: the HTML of a page does not carry the links of the whole site.

## Install

::: code-group

```sh[npm]
npm i -D @chialab/vitepress-plugin-csf vitepress vue
```

```sh[yarn]
yarn add -D @chialab/vitepress-plugin-csf vitepress vue
```

```sh[pnpm]
pnpm add -D @chialab/vitepress-plugin-csf vitepress vue
```

:::

## Usage

The stories are configured once, with `defineStories`, in a module of their own: the config of the site, the pages of its dynamic route, the scripts that render other pages (the READMEs) and the config of Vitest import it, and take from it what they need, without repeating the options nor creating the plugins themselves.

::: code-group

```ts[docs/.vitepress/stories.ts]
import { defineStories } from '@chialab/vitepress-plugin-csf';

export default defineStories({
    root: new URL('../..', import.meta.url).pathname,
    stories: ['src/**/*.stories.ts'],
    docs: ['src/**/*.mdx'],
    preview: './src/preview.ts',
    theme: './src/theme.css',
    cem: { sources: ['src/**/*.ts'] },
    config: {
        tags: { beta: { label: 'Beta', type: 'warning' } },
    },
});
```

```ts[docs/.vitepress/config.ts]
import { defineConfig } from 'vitepress';
import stories from './stories';

export default defineConfig({
    title: 'Components',
    vite: { plugins: [stories.plugins()] },
});
```

```ts[docs/.vitepress/theme/index.ts]
export { default } from '@chialab/vitepress-plugin-csf/theme';
```

```md[docs/components/[id].md]
<!-- @content -->
```

```ts[docs/components/[id].paths.ts]
import stories from '../.vitepress/stories';

export default stories.paths();
```

:::

The object of `defineStories` has:

- `options`: the options, with their defaults;
- `plugins()`: the plugins of the site, for `vite.plugins`;
- `paths()`: the dynamic route of the pages;
- `links()`, `storyFiles()` and `searchRender()`: the links of the pages by the id of their entry, the files of the pages of the stories and the render of the local search (see [Search](#search));
- `markdown(input)` and `writeMarkdown(options)`: the markdown of other pages with the configuration of the site (see [Pages outside the site](#pages-outside-the-site));
- `visualTests(options)`: a project of Vitest for the visual regression tests of the stories (see [Visual tests](#visual-tests)).

The functions of the package (`vitepressCsf`, the default export, `paths`, `entryLinks`, `storyFiles`, `searchRender`, `markdownOptions`) take the options too, for a site that keeps them as a plain object (`defineConfig`).

The default export is the plugins of the site, for `vite.plugins`: the stories, the analysis of the elements, the frame of the stories (`__csf/preview.html`), and the docs pages of the dynamic route. The title, the logo, the navigation and the search are the ones of the config of VitePress.

`paths` is the dynamic route of the site: the pages of a component are in a folder of its own, with its docs page at `/components/<title>/` and a page for every story at `/components/<title>/<name>` (`/components/forms-button/` and `/components/forms-button/primary` for the ids `forms-button--docs` and `forms-button--primary`). The links of the sidebar, of the footer and of `<LinkTo>` go there; `entryLink(route, entry)` gives the link of an entry, and `stories.links()` the links of all the entries by their id, to rewrite other links to the pages. The args of the controls are in the query of the address of a story. Its docs pages are placeholders that the plugins of the site fill when VitePress compiles them, so the route needs the plugins too. The markdown of a page links its assets (`import cover from './cover.webp?url'`) from the root of the project: the plugins find them there when the site does not have them. The route is the `route` option: move the `[id].md` and `[id].paths.ts` files with it.

The theme extends the default theme. To extend it further:

```ts[docs/.vitepress/theme/index.ts]
import Csf from '@chialab/vitepress-plugin-csf/theme';

export default {
    extends: Csf,
    enhanceApp({ app }) {
        // …
    },
};
```

Its `Layout` passes its slots to the layout of the default theme: fill the [layout slots](https://vitepress.dev/guide/extending-default-theme#layout-slots) of VitePress (`layout-bottom`, `doc-before`, `nav-bar-content-after`, …), for example with a footer of the site:

```ts[docs/.vitepress/theme/index.ts]
import Csf from '@chialab/vitepress-plugin-csf/theme';
import { h } from 'vue';
import SiteFooter from './SiteFooter.vue';

export default {
    extends: Csf,
    Layout: () => h(Csf.Layout, null, { 'layout-bottom': () => h(SiteFooter) }),
};
```

For the types of the virtual modules of the theme, add `@chialab/vitepress-plugin-csf/client` to the `types` of the `tsconfig.json` of the site.

## Options

#### `stories`, `docs`

The globs of the stories modules and of the MDX pages, relative to `root`.

#### `root`

The folder of the globs and of the modules of the options. Default: the working directory.

#### `preview`

The module of the preview of the stories, created with `definePreview` of [`vite-plugin-csf`](./vite-plugin-csf.md#factories-csf-4): the stories of CSF 4 create their meta from it, the [visual tests](#visual-tests) render the stories with it, and it is the project annotations of the stories of CSF 3 when `project` is not set.

#### `previewId`

The specifier the stories import the preview with, when they cannot import it by a path of their package (a preview at the root of a monorepo): `'#stories/preview'`. It resolves to `preview` in the site, in the markdown of the pages and in the visual tests. Map it in the `paths` of the `tsconfig.json` for its types.

#### `project`

The module of the project annotations of the stories of CSF 3, as in [`vite-plugin-csf`](./vite-plugin-csf.md). Default: `preview`.

#### `theme`

The stylesheet of the stories: the frame of the stories and the pages of the docs load it. It wins over the defaults of the frame, also from a cascade layer: the fonts, the variables and the text of the default theme of VitePress, as in its pages, and the box sizing. In a build, the frame also has the CSS that the modules of the stories import (`import './style.css'`), without the styles of VitePress: VitePress writes the CSS of the whole site in one file, the frame has its own (`__csf/preview.css`). With the dark theme the document of the frame has the `dark` class, as the site: a theme that maps its tokens on the variables of VitePress follows the theme of the site in the frame too.

#### `config`

What the site shows of the stories: the [`PreviewConfig`](./vite-plugin-csf.md#viewers) of `vite-plugin-csf` (the order and the tags of the sidebar, the viewports, the color vision simulations, the globals). The badge of a tag has a `type` of the badges of VitePress: `info` (the default), `tip`, `warning` or `danger`.

`tools` sets the tools of the preview of a story, by id: `viewport`, `vision` and the ids of the globals (`theme`, `direction`, `motion`, …). All are shown by default; a tool set to `false` is not. A global without its tool has its default value: with `{ theme: false }`, the `auto` theme of the stories follows the appearance toggle of VitePress.

```ts
export default defineConfig({
    // …
    config: { tools: { theme: false } },
});
```

#### `cem`

The options of [`vite-plugin-cem`](./vite-plugin-cem.md): the controls of the stories and the API of the elements come from the analysis of its `sources`. The markdown of the pages and the site share one analysis of the sources in a process: they are analyzed once.

#### `blocks`

The modules the MDX pages import their blocks from. Default: `['@chialab/vitepress-plugin-csf/blocks']`.

#### `route`

The path of the pages of the entries. Default: `/components/`. With `route: '/docs/'`, the dynamic route is `docs/[id].md` and the pages are `/docs/<section>/<component>/` and `/docs/<section>/<component>/<name>`.

#### `markdown`

How the MDX pages are rendered to markdown, in Node, for the pages of the site: the options `plugins` and `noExternal` of [`vite-plugin-csf/markdown`](./vite-plugin-csf.md#markdown). The markdown is rendered by a Vite of its own, without the plugins of `vite.plugins`: give it the ones that the modules of the pages need (aliases, sub-imports, JSX, …), and the packages to bundle with the pages because they need those plugins.

```ts
defineConfig({
    // …
    markdown: { noExternal: ['@my/components'], plugins: [aliasesPlugin()] },
});
```

### Pages outside the site

`writeMarkdown` writes the markdown of other MDX pages with the configuration of the site, the READMEs of the packages for example, in one build: the blocks, the plugins of the stories, of the preview and of the analysis of the elements, and the ones of the `markdown` option. The names of the pages are the paths of their markdown files in `outDir` (relative to `root`, the default), without the extension:

```ts[scripts/readme.ts]
import stories from '../docs/.vitepress/stories.ts';

await stories.writeMarkdown({
    input: { 'packages/button/README': 'packages/button/src/button.mdx' },
});
```

`markdown(input)` (or `markdownOptions(options, input)`) gives the same options to [`vite-plugin-csf/markdown`](./vite-plugin-csf.md#markdown), for another use of the markdown of the pages.

### Visual tests

`visualTests` is a project of [Vitest](https://vitest.dev/guide/projects) for the visual regression tests of the stories, with [`vitest-csf-visual-regression`](./vitest-csf-visual-regression.md) (install it): the stories of the `stories` globs, rendered with the `preview` (with `previewId`) and with the controls of the analysis of the elements, as in the site. Its options are the ones of the plugin, without `project` and `include`, and the `name` of the project (default: `visual`). The project extends the config of the root, with the browser and the options of the screenshots; Vitest concatenates the lists of the root with the ones of a project, so the `include` of the other tests goes in a project of their own:

```ts[vitest.config.ts]
import { defineConfig, mergeConfig } from 'vitest/config';
import stories from './docs/.vitepress/stories.ts';

export default defineConfig({
    test: {
        browser: { enabled: true /* … */ },
        projects: [
            { extends: true, test: { name: 'unit', include: ['src/**/*.test.ts'] } },
            mergeConfig(stories.visualTests({ networkIdleTimeout: 30_000 }), { test: { testTimeout: 30_000 } }),
        ],
    },
});
```

## Docs

The stories of the MDX pages (`<Canvas of>`) are rendered in the page, with the globals of the site, once they get near the viewport; a story with `parameters.docs.story.inline: false` is rendered in a frame, as tall as the story, or as `parameters.docs.story.iframeHeight`. Their `play` functions run only with `parameters.docs.story.autoplay: true`. The source of a story is not in the docs page: its page shows it, with the args, and the markdown of the page for the machines has it (see [Markdown for the machines](#markdown-for-the-machines)).

The styles of the docs of VitePress do not apply to the stories rendered in the page: the stories have the `vp-raw` class, and the plugin adds the [`postcssIsolateStyles`](https://vitepress.dev/guide/markdown#raw) plugin of VitePress to the PostCSS options of the site. A project with a PostCSS config file of its own (or `css.postcss` as a path) adds `postcssIsolateStyles()` to it.

The blocks `ArgTypes`, `LinkTo`, `DesignToken` and `TokenGrid` are components of the theme; alerts and code groups are the ones of VitePress.

The HTML of a page, for the clients without JavaScript and the crawlers, also has what only the browser renders: the API of the elements, from the markdown of the page. The API is shown until the theme loads it, with its headings as bold text, out of the outline of the page.


## Markdown for the machines

The plugin publishes no markdown of its own: [`vitepress-plugin-llms`](https://github.com/okineadev/vitepress-plugin-llms) writes `llms.txt`, `llms-full.txt` and the markdown of every page, and gives the pages a "Copy page" button. Add it after the plugins of the stories, which fill the docs pages before it reads them, and leave the pages of the stories out (`stories.storyFiles()` gives their files):

```ts[docs/.vitepress/config.ts]
import { defineConfig } from 'vitepress';
import llmstxt, { copyOrDownloadAsMarkdownButtons } from 'vitepress-plugin-llms';
import stories from './stories';

export default defineConfig({
    markdown: { config: (md) => md.use(copyOrDownloadAsMarkdownButtons) },
    vite: { plugins: [stories.plugins(), llmstxt({ ignoreFiles: stories.storyFiles() })] },
});
```

The docs pages give it what only the browser renders: the API of the elements, and the name and the source of every story (`<llm-only>`, which the site leaves out). Without `vitepress-plugin-llms`, the pages leave that content out. Its markdown is written by the build; in the dev server, the plugin serves the markdown of a docs page (`/components/<section>/<component>.md`, as `vitepress-plugin-llms` writes it) when it is asked, rendered with its content for the machines, for its button.

## Search

The [local search](https://vitepress.dev/reference/default-theme-search#local-search) of VitePress reads the pages from the disk, so it does not find the pages of the dynamic route. `searchRender` renders them for it: the docs pages with their markdown in a build, with the sources of the stories, so that the sources of the stories and the API of the elements are searched too, and with their MDX source in the dev server, so that the index is ready without rendering every page (the headings that the page does not have, like the tabs of a code group, become text of the section before them), the page of every story with the name of the story, the title of its component and its tags. The entries with a hidden tag are left out, and the other pages are rendered as the search does, or by the function given as its second argument. The stories are indexed once: in the dev server, the search finds the stories added after it started once it is restarted.

```ts
// .vitepress/config.ts
import stories from './stories';

export default defineConfig({
    themeConfig: {
        search: { provider: 'local', options: { _render: stories.searchRender() } },
    },
    vite: { plugins: [stories.plugins()] },
});
```

## Globals

The globals are set in the side panel of the page of the stories and kept for every page; the panel collapses with the "Tools" toggle of its header, also for every page. The header also links to the preview of the story in a new tab. Both buttons show an icon only, and their labels are for assistive technologies (`aria-label`). The `auto` theme follows the appearance of the site.
