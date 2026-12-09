# workbench

A [Vite](https://vite.dev/) workbench for the [CSF](https://storybook.js.org/docs/api/csf) stories of web components: a shell with the stories, their controls and an accessibility check, built as a static site.

The stories are the ones of [`vite-plugin-csf`](./vite-plugin-csf.md), rendered by the adapter of the project annotations; their controls come from the analysis of the custom elements of [`vite-plugin-cem`](./vite-plugin-cem.md).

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

The dev server serves the shell at every path; the build emits a static site, with the shell at the path of every story, so that any static host serves it. The workbench needs an absolute `base` URL (`/` by default): the shell is emitted at many depths.

## URLs

Every story has its path, made of its title, one segment per level, and of its name: `Forms/Button` › `With icon` is at `forms/button/with-icon/`. The args set in the controls are in the query (`?args={"label":"Send"}`), the globals are kept by the browser. The base URL is the home page: the first story of the sidebar.

The URLs of Storybook keep working: the shell turns `?path=/story/<id>` into the path of the story, and `iframe.html?id=<id>` sends to the preview.

The pages of the workbench are served at `workbench/` from the base URL, wherever the package is installed. The preview of a story is `workbench/preview/preview.html`, with:

- `id`: the id of the story;
- `args`: a JSON object with the args;
- `globals`: a JSON object with the globals;
- `embed`: the page is embedded in another site, which can host it from another origin. The preview posts its height to the parent window (`{ type: 'workbench:resize', height }`).

The preview is the `<wb-preview>` element: its properties start from the query string (`story`, `args`, `globals`, `embed`), and a change of them renders the story again. Its state is in properties reflected to attributes: `layout` (the `layout` parameter of the story), `ready` when the story is rendered and `played` when its `play` function ran: tools that take screenshots of the stories wait for them (`wb-preview[played]`).

The shell and the preview are DNA components. When the project has its own DNA, of the same major version, the pages use it (`resolve.dedupe`): the shell, the preview and the stories share one DNA. Otherwise the pages use the DNA of the workbench.

## Options

The options of [`vite-plugin-csf`](./vite-plugin-csf.md#options) (`stories`, `project`), and:

#### `cem`

Type: `CemPluginOptions`

The options of [`vite-plugin-cem`](./vite-plugin-cem.md), with `sources`: the sources of the custom elements to analyze. The controls of a story are the ones of the element of its `component`, loaded with the story. By default no element is analyzed and no manifest is emitted.

#### `theme`

Type: `string`

A stylesheet of the project, imported by the preview before the stories: the design tokens, the fonts, the base styles of the components. It is also the module `virtual:workbench/theme.css`, for the stylesheets of the project.

#### `head`

Type: `string`

Markup added to the `<head>` of the shell: a favicon, a manifest, …

#### `config`

Type: `WorkbenchConfig`

What the shell and the preview show. It is plain data: `defineConfig` of `@chialab/workbench/vite` types it in a module of its own.

| Key            | Description                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`        | Name of the project: the title of the shell and of the pages.                                                                                           |
| `version`      | Version shown under the sidebar, with `commit`.                                                                                                         |
| `brand`        | `logo`: a file of the public directory shown in the sidebar (`src`, `alt`, `height`, and `withTitle` to show the title after it).                       |
| `links`        | Links under the title (`label`, `href`, `icon`): `icon` is `github`, `globe`, `book`, … or `<svg>` markup.                                              |
| `fonts`        | `sans` and `mono` font families of the shell and of the preview, and the `stylesheet` that loads them.                                                  |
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
