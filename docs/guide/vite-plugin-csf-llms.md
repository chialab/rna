# vite-plugin-csf-llms

The MDX docs of [CSF](https://storybook.js.org/docs/api/csf) stories for the machines, with [Vite](https://vite.dev/): the markdown of every page (`docs/<id>.md`), [`llms.txt`](https://llmstxt.org) and `llms-full.txt`.

The markdown of the pages comes from the [markdown environment](./vite-plugin-csf#markdown) of `@chialab/vite-plugin-csf/markdown`, which the config must have.

## Install

::: code-group

```sh[npm]
npm i -D @chialab/vite-plugin-csf-llms
```

```sh[yarn]
yarn add -D @chialab/vite-plugin-csf-llms
```

```sh[pnpm]
pnpm add -D @chialab/vite-plugin-csf-llms
```

:::

## Usage

```ts
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import markdownPlugin from '@chialab/vite-plugin-csf/markdown';
import llmsPlugin from '@chialab/vite-plugin-csf-llms';
import { defineConfig } from 'vite';

const docs = ['src/**/*.mdx'];
const markdown = markdownPlugin({ input: docs, blocks: ['@storybook/addon-docs/blocks'] });

export default defineConfig({
    plugins: [
        ...markdown.plugins,
        csfPlugin({ project: './.storybook/project.ts' }),
        llmsPlugin({ docs, title: 'My components', site: 'https://example.com' }),
    ],
});
```

- In dev, the files are rendered when asked.
- In a build, they are emitted with the client: `vite build` builds the `markdown` environment with it, in parallel.

Another plugin finds the `api` of the plugin by its name, `LLMS_PLUGIN`: `pages()` gives the docs pages with their markdown and their description, `url(page)` the absolute URL of the markdown of a page.

## Options

### `docs`

The globs of the MDX pages, relative to the Vite root.

### `title`

The title of the site, of `llms.txt` and of `llms-full.txt`.

### `site`

The origin of the published site (`https://example.com`), for the absolute URLs of `llms.txt`. Without it, the URLs start from the base URL.

### `summary`

The summary of the site in `llms.txt`, under the title.

### `sections`

Markdown sections of `llms.txt` before the list of the pages (a `## Skill` with its links…). It gets the function that makes the path of a file of the site an absolute URL.

## Files

| File | What |
| --- | --- |
| `docs/<id>.md` | The markdown of a page. The description of a page is its first line in bold (`**A button.**`), or its first paragraph. |
| `llms.txt` | The title, the summary, the sections, and the pages by the first segment of their title, with their description. |
| `llms-full.txt` | Every page, one after the other. |
