# workbench

A [Vite](https://vite.dev/) workbench for the [CSF](https://storybook.js.org/docs/api/csf) stories and the MDX docs of web components: a shell with the stories, their controls, an accessibility check and their unit tests, and the pages of the docs, built as a static site.

The stories are the ones of [`vite-plugin-csf`](./vite-plugin-csf.md), rendered by the adapter of the project annotations; their controls, and the API of the elements in the docs, come from the analysis of the custom elements of [`vite-plugin-cem`](./vite-plugin-cem.md). The docs are MDX pages, also exported as markdown with [`vite-plugin-csf/markdown`](./vite-plugin-csf.md#markdown) and published for the machines with [`vite-plugin-csf-llms`](./vite-plugin-csf-llms.md).

## Install

::: code-group

```sh[npm]
npm i -D @chialab/workbench
```

```sh[yarn]
yarn add -D @chialab/workbench
```

```sh[pnpm]
pnpm add -D @chialab/workbench
```

:::

## Usage

The workbench is a Vite plugin: the config of the workbench is a Vite config of its own (`vite.config.workbench.ts`, …), with the plugins that the stories need.

```ts[vite.config.workbench.ts]
import workbench from '@chialab/workbench/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        workbench({
            stories: ['src/**/*.stories.{ts,tsx}'],
            docs: ['src/**/*.mdx', 'docs/**/*.mdx'],
            project: './.workbench/project.ts',
            cem: { sources: ['src/**/*.{ts,tsx}', '!src/**/*.stories.tsx'] },
            theme: './.workbench/theme.css',
            config: {
                title: 'My components',
                links: [{ label: 'GitHub', href: 'https://github.com/me/components', icon: 'github' }],
            },
        }),
    ],
});
```

```sh
vite --config vite.config.workbench.ts
vite build --config vite.config.workbench.ts
```

The dev server serves the shell at every path; the build emits a static site, with the shell at the path of every story and of every docs page, so that any static host serves it. The workbench needs an absolute `base` URL (`/` by default): the shell is emitted at many depths.

`vite build` builds the pages and, in parallel, the markdown of the docs (the `markdown` environment of `vite-plugin-csf/markdown`). From the JavaScript API, build with `createBuilder(config).then((builder) => builder.buildApp())`: `build()` builds the pages alone.

## URLs

Every story has its path, made of its title, one segment per level, and of its name: `Forms/Button` › `With icon` is at `forms/button/with-icon/`. The docs page of a title is at the path of the title: `forms/button/`. The args set in the controls are in the query (`?args={"label":"Send"}`), the globals are kept by the browser. The base URL is the home page: the first story of the sidebar.

The URLs of Storybook keep working: the shell turns `?path=/story/<id>` and `?path=/docs/<id>` into the path of the entry, and `iframe.html?id=<id>` sends to the preview (to the docs page with `viewMode=docs`).

The pages of the workbench are served at `workbench/` from the base URL, wherever the package is installed. The preview of a story is `workbench/preview/preview.html`, with:

- `id`: the id of the story;
- `args`: a JSON object with the args;
- `globals`: a JSON object with the globals;
- `embed`: the page is embedded in another site, which can host it from another origin. The preview posts the height of the story to the parent window (`{ type: 'workbench:resize', height, layout }`), and the page does not scroll, unless the story is fullscreen.

The preview is the `<wb-preview>` element: its properties start from the query string (`story`, `args`, `globals`, `embed`), and a change of them renders the story again. Its state is in properties reflected to attributes: `layout` (the `layout` parameter of the story), `ready` when the story is rendered and `played` when its `play` function ran: tools that take screenshots of the stories wait for them (`wb-preview[played]`).

The docs page of an MDX page is `workbench/docs/docs.html?id=<id>`, the `<wb-docs>` element (see [Docs](#docs)).

The shell, the preview and the docs are DNA components. When the project has its own DNA, of the same major version, the pages use it (`resolve.dedupe`): the shell, the preview and the stories share one DNA. Otherwise the pages use the DNA of the workbench.

## Options

The options of [`vite-plugin-csf`](./vite-plugin-csf.md#options) (`stories`, `project`), and:

#### `cem`

Type: `CemPluginOptions`

The options of [`vite-plugin-cem`](./vite-plugin-cem.md), with `sources`: the sources of the custom elements to analyze. The controls of a story are the ones of the element of its `component`, loaded with the story. By default no element is analyzed and no manifest is emitted.

#### `docs`

Type: `string[]`

Globs of the MDX pages, relative to the Vite root. See [Docs](#docs).

#### `docsPage`

Type: `string`

A module whose default export is the element of the docs pages: a subclass of `DocsPage` that adds the parts of the project around the page. See [The page of the docs](#the-page-of-the-docs).

#### `mdx`

Type: `{ jsxImportSource?: string; render?: string }`

The JSX runtime of the MDX pages (`@chialab/dna` by default), and a module whose default export renders a page: `(Content, props, root) => void | Promise<void>`. It is required with a runtime other than DNA, for example with React:

```ts
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

export default (Content, props, root) => flushSync(() => createRoot(root).render(createElement(Content, props)));
```

#### `markdown`

Type: `MarkdownOptions`

The options of [`vite-plugin-csf/markdown`](./vite-plugin-csf.md#options-1) but `input` and `blocks`: the pages are the ones of `docs`, and their blocks are the ones of `@chialab/workbench/blocks`. With `outDir`, the build also writes the markdown of every page (the READMEs of the packages, …).

#### `export`

Type: `{ site?: string; summary?: string; sections?: (url: (path: string) => string) => string }`

The export of the docs (see [Export](#export)), the options of [`vite-plugin-csf-llms`](./vite-plugin-csf-llms.md#options) but `docs` and `title`: the origin of the published site, for the absolute URLs of `llms.txt`, a summary of the site, and markdown sections of `llms.txt` before the list of the pages.

#### `tests`

Type: `boolean | { config?: string; projects?: string[]; browser?: string }`

The tests panel (see [Tests](#tests)): `true`, or the Vitest options of the runs: the config, relative to the Vite root (default: the one Vitest finds from the root), the projects to run and the browser of the browser mode, among the instances of the config.

#### `theme`

Type: `string`

A stylesheet of the project, imported by the preview and by the docs before the stories: the design tokens, the fonts, the base styles of the components. It is also the module `virtual:workbench/theme.css`, for the stylesheets of the project.

#### `head`

Type: `string`

Markup added to the `<head>` of the shell: a favicon, a manifest, …

#### `config`

Type: `WorkbenchConfig`

What the shell, the preview and the docs show. It is plain data: `defineConfig` of `@chialab/workbench/vite` types it in a module of its own.

| Key            | Description                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`        | Name of the project: the title of the shell and of the pages.                                                                                           |
| `version`      | Version shown under the sidebar, with `commit`.                                                                                                         |
| `brand`        | `logo`: a file of the public directory shown in the sidebar (`src`, `alt`, `height`, and `withTitle` to show the title after it).                       |
| `links`        | Links under the title (`label`, `href`, `icon`): `icon` is `github`, `globe`, `book`, … or `<svg>` markup.                                              |
| `fonts`        | `sans` and `mono` font families of the shell, of the preview and of the docs, and the `stylesheet` that loads them.                                    |
| `order`        | Order of the sections and pages of the sidebar, by title (`Forms` or `Forms/Button`). The others come last, alphabetically.                             |
| `tags`         | How the sidebar shows the stories with a tag: a badge (`label`, `color`), or not at all (`hidden`): `{ beta: { label: 'Beta', color: 'amber' }, internal: { hidden: true } }`. |
| `viewports`    | Sizes of the preview (`id`, `label`, `width`, `height`).                                                                                                |
| `visions`      | Simulations of color vision deficiencies, as a color `matrix` or a CSS filter (`css`).                                                                  |
| `layout`       | Sizes in pixels of the resizable panels (`toc`, `panel`) and the minimum width of the preview.                                                          |
| `globalTypes`  | The globals of the toolbar, passed to the stories in `context.globals`. The preview applies `theme`, `locale`, `direction` and `motion` to its document. |
| `globalParams` | Globals also passed to the preview as URL parameters, by global id: `{ locale: 'lng' }`.                                                                |

The globals of the default configuration are the theme (light, dark or the one of the system), the direction of the text and the reduced motion.

The preview does not set variables on its document: the ones of its document are the `theme` of the project. The fonts of the workbench are on `<wb-preview>` (`--wb-font-sans` and `--wb-font-mono`).

## Stories

The `layout` parameter of a story sets how the preview shows it: `padded` (the default), `centered` or `fullscreen`.

```ts
export const Page: StoryObj = {
    parameters: { layout: 'fullscreen' },
};
```

## Docs

The docs are MDX pages, found by the globs of `docs`. The `<Meta>` of a page gives its title: the one of a stories module (`<Meta of={ButtonStories} />`), or its own (`<Meta title="Guide/Getting started" />`). A page is listed in the sidebar with the stories of its title, before them; a page alone in its title is a link of its own. The modules a page imports as namespaces (`import * as ButtonStories from './button.stories'`) are loaded with it, for its canvases.

```mdx
import { ArgTypes, Canvas, Meta } from '@chialab/workbench/blocks';
import * as ButtonStories from './button.stories';

<Meta of={ButtonStories} />

# Button

<Canvas of={ButtonStories.Primary} />

> [!TIP]
> Use a short label.

<ArgTypes of="my-button" />
```

The pages import their blocks from `@chialab/workbench/blocks`, which also exports the types of the stories (`Meta`, `StoryObj`, `Args`, …): a project imports its blocks and the types of its stories from the workbench alone. The blocks are custom elements (`wb-*`), so that they work with any JSX runtime of the pages:

| Block                                         | Description                                                                                                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<Meta of={Stories} />`, `<Meta title="…" />` | The title of the page, and its tags (`tags={['beta']}`).                                                                                                                        |
| `<Canvas of={Stories.Primary} />`             | A story, rendered in the page with the globals of the workbench. A story with `parameters.docs.story.inline: false` is rendered in a frame of the preview, as tall as the story (`iframeHeight` sets its height). |
| `<ArgTypes of="my-button" />`                 | The API of an element: its attributes, properties, events, slots, CSS parts and properties, methods, from the analysis of the custom elements.                                 |
| `<LinkTo kind="Forms/Button" story="Primary">` | A link to a story, or to the docs page of a title without `story`.                                                                                                             |
| `<DesignToken name="--color-primary" type="background" />` | The card of a design token of the `theme`: `color`, `background`, `shadow`, `radius`, `spacing`, `size`, `family` or `weight`. `<TokenGrid>` (or `<TokenGrid list>`) lays them out. |

The markdown of the pages has two extensions of VitePress: code groups (`::: code-group` and fenced blocks with a `[label]`) and the alerts of GitHub (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`).

The docs page adds a "Copy as Markdown" button, a copy button to the code blocks, the anchors of the headings and an "On this page" list of the `h2` and `h3`. The links of the page open in the whole window, or in a new tab when they lead to another site. Until the page is rendered a ghost of it covers the frame; `<wb-docs>` has the `ready` attribute once it is.

### The page of the docs

The page is the `DocsPage` element of `@chialab/workbench/blocks`. A project extends it to add its own parts around the content, like the `DocsContainer` of Storybook, and gives its module to the `docsPage` option:

```tsx[.workbench/docs-page.tsx]
import { customElement } from '@chialab/dna';
import { DocsPage } from '@chialab/workbench/blocks';

@customElement('my-docs-page')
export default class MyDocsPage extends DocsPage {
    render() {
        return (
            <>
                {super.render()}
                <footer>…</footer>
            </>
        );
    }
}
```

The content of the page is rendered in its `content` element, the "On this page" list in its `toc` element: the template of the page places them, and does not render their children.

The docs page has the `theme` of the project on its document, and Tailwind with the `wb` prefix, like the shell: its classes are `wb:*` utilities (`wb:flex`), its variables `--wb-*` (`--wb-color-zinc-200`) and it adds no preflight, so the stories in the page keep the styles of the project, Tailwind or not. The prose of the page stops at the stories and at the tokens.

### Export

The build exports the docs for the machines (with [`vite-plugin-csf-llms`](./vite-plugin-csf-llms.md)) and for the clients without JavaScript:

- `docs/<id>.md`: the markdown of every page;
- `llms.txt` and `llms-full.txt`, as of [llmstxt.org](https://llmstxt.org): the list of the pages by section, with their description (the first line in bold of the page, or its first paragraph), and all the pages in one file;
- the content of every docs page in the shell at its route, with its description, a link to its markdown and the links to the docs pages as in the sidebar; the home page gets the links too, so that crawlers reach every page. The shell hides them once it runs.

The dev server serves the same files, rendering a page when it is asked for.

## Tests

With the `tests` option, the dev server runs the [Vitest](https://vitest.dev) tests of the stories for the shell, which shows them in the Tests panel: "Run" runs them, and their results come as they run, test by test; "Cancel" stops the run.

```ts[vite.config.workbench.ts]
workbench({
    stories: ['packages/*/src/**/*.stories.ts'],
    tests: {
        projects: ['unit'],
        browser: 'chromium',
    },
});
```

The stories list their test files in the `vitest` field, of the meta or of a story: a path or a glob, or an array of them, relative to the stories module, or to the Vite root when it starts with `/`. Its types are in `@chialab/workbench/csf`.

::: code-group

```ts[button.stories.ts]
import type { Meta, StoryObj } from '@chialab/vite-plugin-csf';

export default {
    title: 'Forms/Button',
    component: 'dna-button',
    // The tests of every story of the module.
    vitest: ['./button.test.ts', './button/*.test.ts'],
} satisfies Meta;

export const Primary: StoryObj = {
    // The tests of this story, after the ones of the meta.
    vitest: './button-primary.test.ts',
};
```

```ts[tsconfig.json]
{
  "compilerOptions": {
    "types": ["@chialab/workbench/csf"]
  }
}
```

:::

The panel of a story shows the tests of the meta of its module and its own ones; the docs pages show no tests. A story without tests has none: there are no tests by default. The field is read without running the module, like the title and the tags: its value is a literal, also through a constant of the module, not the result of a call. The paths that match no file are reported in the panel and in the log of the dev server; the files that the Vitest config does not include (its `include`, its projects) are reported in the panel when they are run: Vitest runs only its own test files.

Vitest is an optional peer dependency of the workbench: it is created on the first run, with its own server (and, in browser mode, its own browser), and it runs the tests with their own config, not with the one of the workbench. The panel is not in the static build, which has no server to run the tests.
