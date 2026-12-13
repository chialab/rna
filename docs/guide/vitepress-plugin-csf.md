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

The stories are configured once, in the Vite config of the project, by the plugin of [`vite-plugin-csf`](./vite-plugin-csf.md): the globs, the preview, the order of the index, the tags and the globals. The analysis of the elements is the plugin of [`vite-plugin-cem`](./vite-plugin-cem.md). The configs of VitePress and of Vitest extend the Vite config, so they have the stories too. The config of VitePress adds the plugin of this package, with what only the site needs: the route of the pages, the stylesheet of the stories, the tools of the preview. Its helpers and its dynamic route read the stories from the Vite config, without repeating their options.

::: code-group

```ts[vite.config.ts]
import cemPlugin from '@chialab/vite-plugin-cem';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        csfPlugin({
            // The root of the project: the site extends this config from its own root.
            root: import.meta.dirname,
            stories: ['src/**/*.stories.ts'],
            docs: ['src/**/*.mdx'],
            preview: './src/preview.ts',
            tags: { beta: { label: 'Beta', type: 'warning' } },
        }),
        cemPlugin({ root: import.meta.dirname, sources: ['src/**/*.ts'], fileName: false }),
    ],
});
```

```ts[docs/.vitepress/config.ts]
import vitepressCsf from '@chialab/vitepress-plugin-csf';
import { mergeConfig } from 'vite';
import { defineConfig } from 'vitepress';
import viteConfig from '../../vite.config';

export default defineConfig({
    title: 'Components',
    // What only the site needs: the dynamic route reads it from the plugin.
    vite: mergeConfig(viteConfig, { plugins: [vitepressCsf({ theme: './src/theme.css' })] }),
});
```

```ts[docs/.vitepress/theme/index.ts]
export { default } from '@chialab/vitepress-plugin-csf/theme';
```

```md[docs/components/[id].md]
<!-- @content -->
```

```ts[docs/components/[id].paths.ts]
export { default } from '@chialab/vitepress-plugin-csf/paths';
```

:::

The plugin of the site finds the plugin of `vite-plugin-csf` in the Vite config, and takes the stories, their index and their preview from it: set its `root`, the folder of the globs and of the modules, because the root of the Vite of VitePress is its source folder (`docs`). Set the `root` of the analysis of the elements for the same reason.

The default export is the plugins of the site, for `vite.plugins` of a config of VitePress that extends the Vite config of the project: the frame of the stories (`__csf/preview.html`), the docs pages of the dynamic route, the theme. The default export of `@chialab/vitepress-plugin-csf/paths` is the dynamic route of the pages, which also gives the local search the render of its pages (see [Search](#search)). VitePress reads the route while it resolves the config of the site, before Vite starts: the route takes the Vite config of the site from that config (`VITEPRESS_CONFIG`, as [`createContentLoader`](https://vitepress.dev/guide/data-loading#createcontentloader) of VitePress does), with the stories of its plugin of `vite-plugin-csf` and the options of the plugin of the site. A server that restarts resolves the config again, and the route reads it again. Outside a site, two functions take the Vite config of the stories and the options of the site:

- `paths(viteConfig, site)`: the same dynamic route, with the config given;
- `resolveOptions(viteConfig, site)`: the options of the site, with the ones of the stories and the defaults.

The title, the logo, the navigation and the search are the ones of the config of VitePress.

`paths` is the dynamic route of the site: the pages of a component are in a folder of its own, with its docs page at `/components/<title>/` and a page for every story at `/components/<title>/<name>` (`/components/forms-button/` and `/components/forms-button/primary` for the ids `forms-button--docs` and `forms-button--primary`). The links of the sidebar, of the footer and of `<LinkTo>` go there; `entryLink(route, entry)` gives the link of an entry. The links of Storybook open the page of their entry, on any page of the site: `?path=/docs/<id>` for a docs page, `?path=/story/<id>` for a story. They can be the links of docs written for Storybook, or the URLs of a site that was a Storybook before. `storybookEntry(href)` gives the id of the entry of such a link. The args of the controls are in the query of the address of a story. Its docs pages are placeholders that the plugins of the site fill when VitePress compiles them, so the route needs the plugins too. The markdown of a page links its assets (`import cover from './cover.webp?url'`) from the root of the project: the plugins find them there when the site does not have them. The route is the `route` option: move the `[id].md` and `[id].paths.ts` files with it.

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

The stories and what the index shows (`order`, `tags`, `globalTypes`, `globalParams`) are the [options of the plugin of `vite-plugin-csf`](./vite-plugin-csf.md#options). The badge of a tag has a `type` of the badges of VitePress: `info` (the default), `tip`, `warning` or `danger`. The options of the plugin of the site are what only the site needs.

#### `route`

The path of the pages of the entries. Default: `/components/`. With `route: '/docs/'`, the dynamic route is `docs/[id].md` and the pages are `/docs/<section>/<component>/` and `/docs/<section>/<component>/<name>`.

#### `theme`

The stylesheet of the stories, relative to the `root` of the stories: the frame of the stories and the pages of the docs load it. The tests and the markdown do not. It wins over the defaults of the frame, also from a cascade layer: the fonts, the variables and the text of the default theme of VitePress, as in its pages, and the box sizing. In a build, the frame also has the CSS that the modules of the stories import (`import './style.css'`), without the styles of VitePress: VitePress writes the CSS of the whole site in one file, the frame has its own (`__csf/preview.css`). With the dark theme the document of the frame has the `dark` class, as the site: a theme that maps its tokens on the variables of VitePress follows the theme of the site in the frame too.

#### `tools`

The tools of the preview of a story, by id: `viewport`, `vision` and the ids of the globals (`theme`, `direction`, `motion`, …). All are shown by default; a tool set to `false` is not. A global without its tool has its default value: with `{ theme: false }`, the `auto` theme of the stories follows the appearance toggle of VitePress.

```ts
vitepressCsf({ tools: { theme: false } });
```

#### `viewports`, `visions`

The presets of the viewport and of the color vision tools: the defaults of [`vite-plugin-csf`](./vite-plugin-csf.md#viewers) (`PREVIEW_DEFAULTS`).

#### `blocks`

The modules the MDX pages import their blocks from. Default: `['@chialab/vitepress-plugin-csf/blocks']`.

#### `markdown`

How the MDX pages are rendered to markdown, in Node, for the pages of the site: the options `plugins` and `noExternal` of [`vite-plugin-csf/markdown`](./vite-plugin-csf.md#markdown). The markdown is rendered by a Vite of its own, without the plugins of `vite.plugins`, with the Vite config of the `root` of the stories, as Vite finds it (`vite.config.ts`, `vite.config.js`, …): its plugins of the stories and of the analysis of the elements, and the ones that the modules of the pages need (aliases, sub-imports, JSX, …). Give it the plugins that the config does not have, and the packages to bundle with the pages in dev because they need those plugins.

```ts
vitepressCsf({ markdown: { noExternal: ['@my/components'], plugins: [aliasesPlugin()] } });
```

### Pages outside the site

`renderPages` of [`vite-plugin-csf/markdown`](./vite-plugin-csf.md#markdown) renders the markdown of other MDX pages with the Vite config of the project, the READMEs of the packages for example, in one build: its plugins of the stories and of the analysis of the elements, with the blocks of the site. It gives the markdown by the absolute path of the page, and the script writes it:

```ts[scripts/readme.ts]
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderPages } from '@chialab/vite-plugin-csf/markdown';
import viteConfig from '../vite.config.ts';

const pages = await renderPages({
    config: viteConfig,
    input: { button: 'packages/button/src/button.mdx' },
    blocks: ['@chialab/vitepress-plugin-csf/blocks'],
});
await writeFile('packages/button/README.md', pages.get(resolve('packages/button/src/button.mdx')) ?? '');
```

### Visual tests

The visual regression tests of the stories are the ones of [`vitest-csf-visual-regression`](./vitest-csf-visual-regression.md), whose plugin the config of Vitest declares. The config extends the Vite config, which has the plugin of `vite-plugin-csf`, so the stories are rendered with the project annotations of the plugin of `vite-plugin-csf` (`virtual:csf/project`, the `preview`), with the preview of `previewId` and with the controls of the analysis of the elements, as in the site: the plugin of the visual tests needs no `project`, and it transforms the stories modules of the `stories` option, which the plugin of `vite-plugin-csf` has: it needs no `include`. The `include` of the project of the tests are the stories that Vitest runs: keep them aligned with the `stories` option.

```ts[vitest.config.ts]
import csfVisualRegressionPlugin from '@chialab/vitest-csf-visual-regression';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

/** The stories, as in the `stories` option of the plugin of `vite-plugin-csf` (`vite.config.ts`): keep them aligned. */
const stories = ['src/**/*.stories.ts'];

export default mergeConfig(
    viteConfig,
    defineConfig({
        test: {
            browser: { enabled: true /* … */ },
            projects: [
                { extends: true, test: { name: 'unit', include: ['src/**/*.test.ts'] } },
                {
                    extends: true,
                    plugins: [csfVisualRegressionPlugin({ networkIdleTimeout: 30_000 })],
                    test: { name: 'visual', include: stories, testTimeout: 30_000 },
                },
            ],
        },
    })
);
```

Vitest concatenates the lists of the config of the root with the ones of a project that extends it: the `include` of the other tests goes in their own project, not in the root.

## Docs

The stories of the MDX pages (`<Canvas of>`) are rendered in the page, with the globals of the site, once they get near the viewport; a story with `parameters.docs.story.inline: false` is rendered in a frame, as tall as the story, or as `parameters.docs.story.iframeHeight`. Their `play` functions run only with `parameters.docs.story.autoplay: true`. The source of a story is not in the docs page: its page shows it, with the args, and the markdown of the page for the machines has it (see [Markdown for the machines](#markdown-for-the-machines)).

The styles of the docs of VitePress do not apply to the stories rendered in the page: the stories have the `vp-raw` class, and the plugin adds the [`postcssIsolateStyles`](https://vitepress.dev/guide/markdown#raw) plugin of VitePress to the PostCSS options of the site. A project with a PostCSS config file of its own (or `css.postcss` as a path) adds `postcssIsolateStyles()` to it.

The blocks `ArgTypes`, `LinkTo`, `DesignToken` and `TokenGrid` are components of the theme; alerts and code groups are the ones of VitePress.

The HTML of a page, for the clients without JavaScript and the crawlers, also has what only the browser renders: the API of the elements, from the markdown of the page. The API is shown until the theme loads it, with its headings as bold text, out of the outline of the page.


## Markdown for the machines

The plugin publishes no markdown of its own: [`vitepress-plugin-llms`](https://github.com/okineadev/vitepress-plugin-llms) writes `llms.txt`, `llms-full.txt` and the markdown of every page, and gives the pages a "Copy page" button. Add it after the plugins of the stories, which fill the docs pages before it reads them, and leave the pages of the stories out. In the folder of the route, the docs page of a component is `<title>/index.md` and the page of a story is `<title>/<name>.md`, so a glob of the pages that are not an index (`ignoreFiles`) leaves the stories out (a docs page with a name other than `docs`, which is not an index, is left out with them). `vitepress-plugin-llms` matches the glob with the source of the pages, and again with the markdown it writes, where the docs page of a component is `<title>.md`: its negation for every output (`ignoreFilesPerOutput`) keeps the docs pages there.

```ts[docs/.vitepress/config.ts]
import vitepressCsf from '@chialab/vitepress-plugin-csf';
import { mergeConfig } from 'vite';
import { defineConfig } from 'vitepress';
import llmstxt, { copyOrDownloadAsMarkdownButtons } from 'vitepress-plugin-llms';
import viteConfig from '../../vite.config';

const stories = 'components/**/!(index).md';

export default defineConfig({
    markdown: { config: (md) => md.use(copyOrDownloadAsMarkdownButtons) },
    vite: mergeConfig(viteConfig, {
        plugins: [
            vitepressCsf(),
            llmstxt({
                ignoreFiles: [stories],
                ignoreFilesPerOutput: { pages: [`!${stories}`], llmsTxt: [`!${stories}`], llmsFullTxt: [`!${stories}`] },
            }),
        ],
    }),
});
```

The docs pages give it what only the browser renders: the API of the elements, and the name and the source of every story (`<llm-only>`, which the site leaves out). Without `vitepress-plugin-llms`, the pages leave that content out. Its markdown is written by the build; in the dev server, the plugin serves the markdown of a docs page (`/components/<section>/<component>.md`, as `vitepress-plugin-llms` writes it) when it is asked, rendered with its content for the machines, for its button.

## Search

The [local search](https://vitepress.dev/reference/default-theme-search#local-search) of VitePress reads the pages from the disk, so it does not find the pages of the dynamic route. With `provider: 'local'`, the dynamic route gives the search the render of its pages (`search.options._render`), with nothing else to configure: VitePress reads the route before it creates the search. The docs pages are indexed with their markdown in a build, with the sources of the stories, so that the sources of the stories and the API of the elements are searched too, and with their MDX source in the dev server, so that the index is ready without rendering every page (the headings that the page does not have, like the tabs of a code group, become text of the section before them). The page of every story is indexed with the name of the story, the title of its component and its tags. The entries with a hidden tag are left out. The other pages are rendered as the search does, or by the `_render` of the config of the site, if it has one. The stories are indexed once: in the dev server, the search finds the stories added after it started once it is restarted.

```ts
// .vitepress/config.ts
export default defineConfig({
    themeConfig: {
        search: { provider: 'local' },
    },
    vite: mergeConfig(viteConfig, { plugins: [vitepressCsf()] }),
});
```

## Globals

The globals are set in the side panel of the page of the stories and kept for every page; the panel collapses with the "Tools" toggle of its header, also for every page. The header also links to the preview of the story in a new tab. Both buttons show an icon only, and their labels are for assistive technologies (`aria-label`). The `auto` theme follows the appearance of the site.
