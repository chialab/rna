# vite-plugin-csf-markdown

The MDX docs of [CSF](https://storybook.js.org/docs/api/csf) stories as static markdown, with [Vite](https://vite.dev/): READMEs of the packages, `llms.txt`, a markdown copy of the docs.

The pages are compiled with markdown blocks (`<Meta>`, `<Canvas>`, `<ArgTypes>`, …) and executed in Node by the `markdown` environment of Vite. `<Canvas>` writes the source of a story with the adapter of the project annotations of [vite-plugin-csf](./vite-plugin-csf), `<ArgTypes>` the API of an element from the analysis of [vite-plugin-cem](./vite-plugin-cem).

## Install

::: code-group

```sh[npm]
npm i -D @chialab/vite-plugin-csf-markdown
```

```sh[yarn]
yarn add -D @chialab/vite-plugin-csf-markdown
```

```sh[pnpm]
pnpm add -D @chialab/vite-plugin-csf-markdown
```

:::

## Usage

The plugin returns the plugins of the config and its `api`:

```ts
import cemPlugin from '@chialab/vite-plugin-cem';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import markdownPlugin from '@chialab/vite-plugin-csf-markdown';
import { defineConfig } from 'vite';

const markdown = markdownPlugin({
    input: { README: 'src/my-button.mdx' },
    outDir: '.',
    blocks: ['@storybook/addon-docs/blocks'],
});

export default defineConfig({
    plugins: [
        ...markdown.plugins,
        // The source of the stories of `<Canvas>`, written by the adapter of the project annotations.
        csfPlugin({ stories: ['src/**/*.stories.ts'], project: './.storybook/project.ts' }),
        // The API tables of `<ArgTypes>`.
        cemPlugin({ sources: ['src/**/*.ts'], fileName: false }),
    ],
});
```

- In a build, the pages are the entries of the `markdown` environment, built by rolldown: `vite build` builds it with the client, in parallel. The markdown of every page is written to `outDir` (only when it changed) and given to the `api`.
- In dev, a page is rendered by the module runner of the environment only when the `api` asks for it: `await markdown.api.render([file])`.

To build the markdown alone, build its environment:

```ts
import { MARKDOWN_ENVIRONMENT } from '@chialab/vite-plugin-csf-markdown';
import { createBuilder } from 'vite';

const builder = await createBuilder({ plugins: markdown.plugins });
await builder.build(builder.environments[MARKDOWN_ENVIRONMENT]);
```

Another plugin finds the `api` by the name of the plugin, `MARKDOWN_PLUGIN`.

The other plugins of the config apply to the `markdown` environment too: keep the ones meant for the browser out of it (`applyToEnvironment`).

## Options

### `input`

The MDX pages: globs relative to the Vite root, or entries by name (`{ README: 'src/my-button.mdx' }`). A page is written to `<outDir>/<name>.md`; the name of a page found by a glob is its path relative to the root, without the extension.

### `outDir`

Where the build writes the markdown of the pages, relative to the Vite root. Without it nothing is written: the markdown is read through the `api`.

### `blocks`

The modules the pages import the blocks from (for example `@storybook/addon-docs/blocks`): in the pages they are the markdown blocks of this package.

### `components`

A module whose named exports replace or add markdown blocks: React components that return markdown. `@chialab/vite-plugin-csf-markdown/blocks` has the blocks of the package, to wrap them, and `storyOf(story)`, the id, the name and the source of a story; `@chialab/vite-plugin-csf-markdown/render` has `createElement` and `renderToString`. For example, a `Canvas` that writes a live story of a VitePress site:

```js
import { storyOf } from '@chialab/vite-plugin-csf-markdown/blocks';

export const Canvas = ({ of }) => {
    const { id, name, source } = storyOf(of);
    return `\n<Story of="${id}" />\n\n\`\`\`html [${name}]\n${source}\n\`\`\`\n`;
};
```

### `noExternal`

The packages bundled with the pages, because they need the plugins of the environment (JSX, sub-imports, …). In a build, the other packages are external and imported by their absolute paths.

### `plugins`

More plugins, of the `markdown` environment only. For example, a plugin that replaces a package never needed to write markdown (a native module, a heavy library) with an empty module:

```ts
const markdown = markdownPlugin({
    input: ['src/**/*.mdx'],
    // In dev, a package is replaced only when it is not external.
    noExternal: ['pdfjs-dist'],
    plugins: [
        {
            name: 'stub-pdfjs',
            // Before the resolution of Vite, which would find the package.
            enforce: 'pre',
            resolveId: (id) => (id === 'pdfjs-dist' ? '\0stub:pdfjs-dist' : null),
            load: (id) => (id === '\0stub:pdfjs-dist' ? 'export const GlobalWorkerOptions = {};' : null),
        },
    ],
});
```

## VitePress

The pages of a [VitePress](https://vitepress.dev/) site, with the stories mounted live, in two steps.

First, a build of the `markdown` environment writes the pages in the source folder of the site, before `vitepress build` (or `vitepress dev`), with blocks of the site: a `Canvas` that writes `<Story of="…" />` and the source (see [`components`](#components)), a `CodeGroup` that keeps the `::: code-group` of VitePress. Without `@chialab/vite-plugin-cem`, `<ArgTypes>` writes nothing:

```ts
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import markdownPlugin, { MARKDOWN_ENVIRONMENT } from '@chialab/vite-plugin-csf-markdown';
import { createBuilder } from 'vite';

const markdown = markdownPlugin({
    input: ['src/**/*.mdx'],
    outDir: 'docs',
    blocks: ['@storybook/addon-docs/blocks'],
    components: './docs/.vitepress/blocks.ts',
});

const builder = await createBuilder({
    configFile: false,
    plugins: [...markdown.plugins, csfPlugin({ stories: ['src/**/*.stories.ts'], project: './.storybook/project.ts' })],
});
await builder.build(builder.environments[MARKDOWN_ENVIRONMENT]);
```

Then the site has the plugin of the stories, and a `Story` component that mounts a story by its id with `mountStory` of [`@chialab/vite-plugin-csf/page`](./vite-plugin-csf#a-story-in-any-page):

```ts
// docs/.vitepress/config.ts
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { defineConfig } from 'vitepress';

export default defineConfig({
    vite: {
        // The Vite root is the source folder of the site.
        plugins: [csfPlugin({ stories: ['../src/**/*.stories.ts'], project: '../.storybook/project.ts' })],
    },
});
```

```ts
// docs/.vitepress/theme/index.ts
import DefaultTheme from 'vitepress/theme';
import { defineComponent, h, onBeforeUnmount, onMounted, ref } from 'vue';

const Story = defineComponent({
    props: { of: { type: String, required: true } },
    setup(props) {
        const element = ref<HTMLElement>();
        let unmount: (() => Promise<void>) | undefined;
        onMounted(async () => {
            // Only in the browser.
            const { mountStory } = await import('@chialab/vite-plugin-csf/page');
            ({ unmount } = await mountStory(props.of, element.value!));
        });
        onBeforeUnmount(() => unmount?.());
        return () => h('div', { ref: element });
    },
});

export default {
    extends: DefaultTheme,
    enhanceApp({ app }) {
        app.component('Story', Story);
    },
};
```

VitePress builds the site with `build()` of Vite, one environment at a time, without `buildApp`: the `markdown` environment is built by its own build, not by the config of the site.

## Blocks

| Block           | Markdown                                                                          |
| --------------- | --------------------------------------------------------------------------------- |
| `<Meta>`        | The front matter: title and category (from the title of the stories), tags, …     |
| `<Canvas>`      | The source of the story, labeled with its name                                    |
| `<ArgTypes>`    | The API of the element: properties, attributes, methods, events, slots, CSS, …    |
| Code groups     | `::: code-group` of VitePress: a `####` heading for every tab                     |
| Alerts          | `> [!NOTE]`, as they are                                                          |
| `<LinkTo>`      | Its label                                                                         |
| `<DesignToken>` | The name and the value of the token                                               |

The blocks read the modules of the other plugins of the config, which apply to the `markdown` environment too:

- `<Canvas>` writes the source of a story with the adapter of the project annotations of [vite-plugin-csf](./vite-plugin-csf#project-annotations) (`virtual:csf/project`, the `project` option of the plugin). Without the plugin, the stories have no source.
- `<ArgTypes>` reads the elements from `virtual:custom-elements` of [vite-plugin-cem](./vite-plugin-cem#elements-in-the-pages), with its `sources` option. Without the plugin, the block writes nothing.
