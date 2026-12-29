# vite-plugin-csf

[Component Story Format](https://storybook.js.org/docs/api/csf) for any renderer, with [Vite](https://vite.dev/): the types and the composition of the stories, their static index and their project annotations as Vite modules.

It has no DOM and no framework: how a story renders is the `adapter` of the project annotations. The stories are plain CSF 3 modules (a default export with the meta, a named export per story), so they keep working with the tools that read CSF, or [factories](#factories-csf-4) of CSF 4 (a meta created from the preview of the project, a story created from the meta).

## Install

::: code-group

```sh[npm]
npm i -D @chialab/vite-plugin-csf
```

```sh[yarn]
yarn add -D @chialab/vite-plugin-csf
```

```sh[pnpm]
pnpm add -D @chialab/vite-plugin-csf
```

:::

## Stories

```ts
import type { Meta, StoryObj } from '@chialab/vite-plugin-csf';

const meta: Meta = {
    title: 'Forms/Button',
    component: 'my-button',
    args: { label: 'Send' },
};

export default meta;

export const Primary: StoryObj = {
    args: { variant: 'primary' },
};
```

The stories are the named exports of the module, but the ones that start with `__`. As in Storybook, the `includeStories` and `excludeStories` of the meta (names, or a regular expression) leave out the other exports (helpers, data), and `__namedExportsOrder` sorts the stories. The index reads them from the source, so they must be static there.

```ts
export default { title: 'Forms/Button', excludeStories: /.*Data$/ } satisfies Meta;

export const itemsData = ['a', 'b'];
```

`composeStory` and `composeStories` merge a story with its meta and the project annotations (args, argTypes, parameters, decorators, `play`) and return a story ready to run in a canvas element (`run`), or to render without mounting it (`render`: the decorated result and its source, also in Node). `composeStories` returns the stories in the order of `__namedExportsOrder` when the module has it, in the order of the keys of the module otherwise: alphabetical for a module namespace (the index has the order of the source). The tags of a story are the ones of the project, of the meta and of the story (`combineTags`): as in Storybook, a `!tag` removes a `tag` that comes before it. The ids (`toId`), the names of the stories (`storyNameFromExport`) and the globals (`normalizeGlobals`) follow Storybook, so the URLs of the stories stay the same.

A project adds its own fields to the stories with a declaration of `StoryExtensions`, and to the meta with one of `MetaExtensions`:

```ts
declare module '@chialab/vite-plugin-csf' {
    interface MetaExtensions {
        /** My tool reads it. */
        myField?: string;
    }

    interface StoryExtensions {
        /** My tool reads it. */
        myField?: string;
    }
}
```

A tool that runs in Node reads them without running the module with `parseCsf` of `@chialab/vite-plugin-csf/vite`: its `fields`, and the ones of each story, are the fields whose value is a literal (a string, an array of strings, …), also through a constant of the module.

### Factories (CSF 4)

The stories can be created from the preview of the project instead of being plain objects. `definePreview` takes the project annotations and returns the preview, whose `meta` creates the meta of a stories module:

```ts[.stories/preview.ts]
import { definePreview } from '@chialab/vite-plugin-csf';

export default definePreview({
    adapter,
    decorators: [withFetchMock],
});
```

```ts[button.stories.ts]
import preview from './.stories/preview';

const meta = preview.meta({
    title: 'Forms/Button',
    component: 'my-button',
    args: { label: 'Send' },
});

export const Primary = meta.story({ args: { variant: 'primary' } });
export const Large = Primary.extend({ args: { size: 'large' } });
```

There is no default export: the stories are the named exports created with `meta.story()` or `story.extend()`. The other exports (helpers, data) are not stories, so they need no `excludeStories`, which, as `includeStories` and `__namedExportsOrder`, still works. A story takes its annotations, or just its `render` function: `meta.story((args) => ...)`.

`story.extend()` creates a story of the same meta that starts from another one: its `args` are merged with the ones of the story, its `argTypes` and `parameters` deeply, its `decorators` and `tags` are concatenated (the decorators of the extension are the outer ones, and a `!tag` removes a tag of the story), and the other annotations (`render`, `play`, …) replace the ones of the story. Its name is not inherited: a story is named after its export, unless it has a `name`. A story that extends one of another module belongs to the meta of the module that extends it.

The stories are composed with the annotations of the preview of their meta: the `project` option of the [Vite plugin](#vite-plugin) is for the stories of CSF 3, which have no preview. A module is CSF 3 or CSF 4, not both: the index skips a module that has a default export and a meta created from a preview, with a warning, and `composeStories` throws. The `project` option can be the module of the preview too, so a project can have the stories of both formats while it moves to CSF 4: its annotations are the ones of `preview.input`.

The index reads the factories without running them. `preview` is a name that the module imports, or the result of a `definePreview(...)` of the module itself; the `title`, the `id`, the tags and the other fields of the meta and of the stories must be static, as in CSF 3. An extension starts from the static fields of the story it extends; the ones of a story that a module imports are not read.

The types are `Preview`, `PreviewMeta` and `PreviewStory`. The args of a meta are the properties of its `component` when the tag is declared in `HTMLElementTagNameMap`, or the ones of the type given to `preview.meta<TArgs>()`:

```ts
const meta = preview.meta<Props<Button>>({ title: 'Forms/Button', component: 'my-button' });
```

`isPreview`, `isMeta` and `isStory` recognize the objects of the factories. `metaOf(module)` is the meta of a stories module, its default export or the meta of its stories, `previewOf(module)` is the preview its CSF 4 stories were created from, and `composeFactoryStory(exportName, story)` composes a story created from a preview. `composeStories` and `findStory` also take `transformProject`, a function that changes the project annotations every story is composed with (the ones of the `project` for the stories of CSF 3, the ones of the preview for the stories of CSF 4): a viewer adds its own decorators to every story this way.

## Project annotations

The project annotations are the module that sets up every story: the `adapter`, and the decorators, parameters, `argTypes` and globals shared by all the stories. The adapter turns the result of a story function into DOM:

```ts
import type { ProjectAnnotations } from '@chialab/vite-plugin-csf';
import { render } from 'my-framework';

const project: ProjectAnnotations = {
    adapter: {
        // The default render of a story without its own: the component with the args.
        render: (args, { component }) => ({ tag: component, props: args }),
        // Mount the result in the canvas, and return a cleanup function.
        mount: (result, canvasElement) => {
            render(result, canvasElement);
            return () => render(null, canvasElement);
        },
        // The markup that documents the story (optional).
        toSource: (result) => toHtml(result),
    },
};

export default project;
```

### Adapters

The package has the adapters of some renderers, as `@chialab/vite-plugin-csf/adapters/<name>`.

#### DNA

`@chialab/vite-plugin-csf/adapters/dna` is the adapter of [DNA](https://github.com/chialab/dna), whose package is an optional peer dependency:

- the default render of a story is its `component` with the args (`<component {...args} />`), as in `@chialab/storybook-dna`;
- a story can return a template of DNA, a string of HTML or a node, mounted in the canvas with the render of DNA;
- the source of a story is the markup of its template (`dnaSource`, a port of the source decorator of `@chialab/storybook-dna`): the properties equal to the default of their element are left out, they are written as their attributes, with their serializer, and objects, arrays and functions are shortened.

`dnaAdapter` reads the defaults and the attributes of the properties from the classes of the elements. `createDnaAdapter({ manifest })` also reads them from the Custom Elements Manifest in the server, where the classes may be missing (the markdown of the docs): `manifest` gives the manifest of an element by its tag, like `loaded` of [vite-plugin-cem](./vite-plugin-cem).

```ts
import { loaded } from 'virtual:custom-elements';
import type { ProjectAnnotations } from '@chialab/vite-plugin-csf';
import { createDnaAdapter } from '@chialab/vite-plugin-csf/adapters/dna';

const project: ProjectAnnotations = {
    adapter: createDnaAdapter({ manifest: loaded }),
};

export default project;
```

## Vite plugin

```ts[vite.config.ts]
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        csfPlugin({
            project: './.stories/project.ts',
            stories: ['src/**/*.stories.ts'],
            docs: ['src/**/*.mdx'],
        }),
    ],
});
```

The pages import the index of the stories and of the MDX pages, and the project annotations (add `@chialab/vite-plugin-csf/client` to the `types` of the `tsconfig.json` for their types):

```ts
import { entries, importers, sources } from 'virtual:csf/index';
```

- `entries`: the static index, read from the sources without running them. An MDX page is a `docs` entry followed by the stories of its `<Meta of={...} />`, a stories module its stories; a story is indexed once, also when more pages show it. The `title`, `id`, `name` and `tags` must be static: literals, or constants of the module. The stories are the named exports of the module, but the meta: the exports of other modules (`export { Story } from './other.stories'`) are not read.
- `importers`: a lazy `import()` of each stories module, and of each MDX page with `pages`.
- `sources`: with `sources`, a lazy `import()` of the source code of the stories of each stories module.

In the environments that render the pages on the server (the SSR of VitePress), `importers` and `sources` are empty: the stories are not imported there.

`virtual:csf/project` is the project annotations (`project`).

A new file, or a change of the title or of the stories of a file, updates the index and reloads the pages in dev.

The other plugins read the index with the `api` of the plugin: `csfApiOf(config.plugins)?.index()` (from `@chialab/vite-plugin-csf/vite`, with the plugins of a resolved config or of a config as it is written, also in nested lists), built again only after a change of an MDX page or of a stories module. The `api` also has the `root` of the globs (`root()`), the module of the project annotations (`project`) and the options as they were given (`options`), for the viewers that show the stories with `order`, `tags` and the globals. In Node, `buildIndex` gives the same for any globs: the dynamic routes of a site, for example. `literal` writes a value in the code of a module (`JSON.stringify`, safe in a `<script>`). `findStory` of the main export loads a story with a given index and project annotations; its `onImport` option is called with the stories module before its stories are composed, to load what the composition needs (the argTypes of the component of its meta, see `metaOf`), and its `transformProject` option changes the project annotations of every story.

### Options

#### `root`

Type: `string`

The folder of the globs of `stories` and `docs`, and of the modules of `project` and `preview` given by a path. Default: the Vite root. Set it in a config that other configs extend with another root: the one of a [VitePress](./vitepress-plugin-csf.md) site is its source folder.

#### `project`

Type: `string`

The module whose default export are the project annotations, or a preview created with `definePreview` (its annotations are the ones used). They are the annotations of the stories of CSF 3: the stories of [CSF 4](#factories-csf-4) are composed with the ones of their own preview. Without it, `virtual:csf/project` has empty annotations: the pages that only read the stories (the markdown of the docs) work, but a story of CSF 3 cannot be rendered without an adapter. Default: `preview`.

#### `preview`

Type: `string`

The module whose default export is the preview of the project, created with `definePreview`: the stories of [CSF 4](#factories-csf-4) create their meta from it. It is the project annotations when `project` is not set.

#### `previewId`

Type: `string`

A specifier that resolves to `preview`, for the stories that cannot import the preview by a path of their own package: in a monorepo, a preview at the root of the repository shared by the stories of every package.

```ts
csfPlugin({ preview: './stories/preview.ts', previewId: '#stories/preview' });
```

```ts
// packages/button/src/button.stories.ts
import preview from '#stories/preview';
```

Map it in the `paths` of the `tsconfig.json` too, for its types (`"#stories/preview": ["./stories/preview.ts"]`).

#### `stories` and `docs`

Type: `string[]`

The globs of the stories modules and of the MDX pages of `virtual:csf/index`, relative to `root`.

The index reads an MDX page up to its first `<Meta />` on its own line, without reading the rest: its namespace imports (the stories module of `<Meta of={Stories} />`, and the other stories modules that the page shows), and the attributes of `<Meta>`. Write the namespace imports before `<Meta>`: one after it is an error when the page is compiled, which names the import to move.

```mdx
import { Canvas, Meta } from '@chialab/vitepress-plugin-csf/blocks';
import * as Stories from './dna-button.stories';
import * as FormStories from '../../dna-form/src/dna-form.stories';

<Meta of={Stories} />
```

#### `pages`

Type: `boolean`

`importers` also imports the MDX pages, for a viewer that compiles them in the browser.

#### `sources`

Type: `boolean`

`sources` imports the source code of the stories. Without it, `sources` is empty and the build emits no chunk for them.

#### `order`, `tags`, `globalTypes`, `globalParams`

What the index of the stories is for the viewers that show it (see [Viewers](#viewers)): the order of the sections and pages of the navigation, by title (`Section` or `Section/Page`); the tags (the label of their badge, whether their entries are listed, and the `type` of the badge for the viewers that have kinds of badges); the globals of the stories, and the ones also passed as URL parameters. The plugin does not read them: a viewer finds them in the `options` of the `api`.

```ts
csfPlugin({
    stories: ['src/**/*.stories.ts'],
    order: ['Home', 'Forms'],
    tags: { beta: { label: 'Beta', type: 'warning' }, internal: { hidden: true } },
    globalParams: { locale: 'lng' },
});
```

## Decorators

`@chialab/vite-plugin-csf/decorators` has ready-made decorators. `withFetchMock` answers the `fetch` calls of a story with the routes of its `fetchMock` parameter: the first route whose `matcher(url, init)` accepts the request answers, after `delay` milliseconds, with a new copy of its `response`, and the other requests go to the network. The routes of all the stories mounted in a page are active, the ones of the last mounted story first, until the stories are unmounted.

A decorator that changes something global puts it back with `context.onUnmount(fn)`: the functions run when the story is unmounted.

```ts
import { withFetchMock } from '@chialab/vite-plugin-csf/decorators';

export const Loaded: StoryObj = {
    decorators: [withFetchMock],
    parameters: {
        fetchMock: { mocks: [{ matcher: (url) => url.pathname === '/api/items', response: { body: '[]' } }] },
    },
};
```

## Custom Elements Manifest

`@chialab/vite-plugin-csf/cem` turns a [Custom Elements Manifest](https://github.com/webcomponents/custom-elements-manifest) into the `argTypes` of the elements (`buildArgTypesIndex`), with the controls inferred from the types of the properties: give them to the stories with the `inferArgTypes` function of the project annotations. `@chialab/vite-plugin-csf/reference` makes the reference of the elements (properties, attributes, events, slots, CSS parts and properties) for their API tables (`buildReferenceIndex`).

The `controls` parameter of a story chooses its controls, as in Storybook: `parameters.controls.include` has the only ones to show, `parameters.controls.exclude` the ones to hide (names, or a regular expression). `filterControls(argTypes, args, parameters)` applies it to the `argTypes`, for the viewers that show the controls.

Both take a whole manifest or the manifest of one element: with [`virtual:custom-elements`](./vite-plugin-cem#elements-in-the-pages) of vite-plugin-cem, a page loads only the elements it shows.

```ts
import { buildArgTypesIndex } from '@chialab/vite-plugin-csf/cem';
import { load } from 'virtual:custom-elements';

const manifest = await load('dna-button');
const argTypes = manifest ? buildArgTypesIndex(manifest)['dna-button'] : undefined;
```

## Markdown

`@chialab/vite-plugin-csf/markdown` renders the MDX docs of the stories as static markdown: READMEs of the packages, a markdown copy of the docs, the pages of a [VitePress](./vitepress-plugin-csf) site.

The pages are compiled with markdown blocks (`<Meta>`, `<Canvas>`, `<ArgTypes>`, …) and executed in Node by the `markdown` environment of Vite. `<Canvas>` writes the source of a story with the adapter of the [project annotations](#project-annotations), `<ArgTypes>` the API of an element from the analysis of [vite-plugin-cem](./vite-plugin-cem). It needs `@mdx-js/mdx` and `react`, optional peer dependencies of the package:

```sh
pnpm add -D @mdx-js/mdx react
```

The headings keep their level, except in a page with a subtitle: a level 2 heading right after the title, without even an empty element (`<span></span>`) between them, as in the docs of Storybook. There, for a better preview in GitHub and VS Code, the subtitle and the other level 2 headings are bold text, and the rest of the headings go up a level. A table stays raw HTML; the content of a `<details>` is markdown, between its tags and its `<summary>`.

### Usage

The plugin returns the plugins of the config and its `api`:

```ts
import cemPlugin from '@chialab/vite-plugin-cem';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import markdownPlugin from '@chialab/vite-plugin-csf/markdown';
import { defineConfig } from 'vite';

const markdown = markdownPlugin({
    input: { README: 'src/my-button.mdx' },
    blocks: ['@storybook/addon-docs/blocks'],
});

export default defineConfig({
    plugins: [
        ...markdown.plugins,
        // The source of the stories of `<Canvas>`, written by the adapter of the project annotations.
        csfPlugin({ project: './.storybook/project.ts' }),
        // The API tables of `<ArgTypes>`.
        cemPlugin({ sources: ['src/**/*.ts'], fileName: false }),
    ],
});
```

- In a build, the pages are the entries of the `markdown` environment, built by rolldown: `vite build` builds it with the client, in parallel. The markdown of every page is given to the `api`: `await markdown.api.render([file])` waits for the build. The plugin writes no file: a script, or another plugin, writes the markdown where it is needed.
- In dev, a page is rendered by the module runner of the environment only when the `api` asks for it: `await markdown.api.render([file])`.

To build the markdown alone, build its environment:

```ts
import { MARKDOWN_ENVIRONMENT } from '@chialab/vite-plugin-csf/markdown';
import { createBuilder } from 'vite';

const builder = await createBuilder({ plugins: markdown.plugins });
await builder.build(builder.environments[MARKDOWN_ENVIRONMENT]);
```

Outside of the build of a site, `renderPages(options)` builds the markdown environment alone, and gives the markdown of the pages by their absolute path, without writing them: a script writes them, the READMEs of the packages for example. With `config`, the Vite config of the project as its config file exports it, the environment has its plugins (the stories and the analysis of the elements, the ones that the modules of the pages need), and the pages are found from its root; `configFile` loads a config file instead. `renderPageVariants` gives the markdown of every variant, and `createPageRenderer` a renderer that stays, for a dev server.

```ts[scripts/readme.ts]
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderPages } from '@chialab/vite-plugin-csf/markdown';
import viteConfig from '../vite.config.ts';

const pages = await renderPages({ config: viteConfig, input: { README: 'src/my-button.mdx' } });
await writeFile('README.md', pages.get(resolve('src/my-button.mdx')) ?? '');
```

Another plugin finds the `api` by the name of the plugin, `MARKDOWN_PLUGIN`.

The other plugins of the config apply to the `markdown` environment too: keep the ones meant for the browser out of it (`applyToEnvironment`).

### Options

#### `input`

The MDX pages: globs relative to the Vite root, or entries by name (`{ README: 'src/my-button.mdx' }`), like the entries of a library build. The name of a page found by a glob is its path relative to the root, without the extension.

#### `blocks`

The modules the pages import the blocks from (for example `@storybook/addon-docs/blocks`): in the pages they are the markdown blocks of this package.

#### `components`

A module whose named exports replace or add markdown blocks: React components that return markdown. `@chialab/vite-plugin-csf/markdown/blocks` has the blocks of the package, to wrap them, and `storyOf(story)`, the id, the name and the source of a story; `@chialab/vite-plugin-csf/markdown/render` has `createElement` and `renderToString`. For example, a `Canvas` that writes a live story of a VitePress site:

```js
import { storyOf } from '@chialab/vite-plugin-csf/markdown/blocks';

export const Canvas = ({ of }) => {
    const { id, name, source } = storyOf(of);
    return `\n<Story of="${id}" />\n\n\`\`\`html [${name}]\n${source}\n\`\`\`\n`;
};
```

#### `variants`

Other sets of blocks, by name: every page is also rendered with each of them, from the same build. A variant is a module like [`components`](#components), or `null` for the blocks of the package alone. `api.render(files, variant)` gives the markdown of a variant, and `renderPageVariants` the pages of every variant (`''` is the one of `components`). For example the pages of a site, with its blocks, and a plain markdown copy of them, in one build:

```js
const pages = await renderPageVariants({
    root,
    input: { button: 'src/button.mdx' },
    components: './docs/.vitepress/blocks.ts',
    variants: { plain: null },
});
pages.get('').get(button); // with the blocks of the site
pages.get('plain').get(button); // with the blocks of the package
```

The blocks of a variant are functions (React components that return markdown): the pages call them through the blocks of the build.

A process that renders the pages again and again (the dev server of a site) can keep one renderer instead: `createPageRenderer` takes the same options without `input` and starts a dev server of the markdown environment alone. `render(input)` gives the pages of every variant like `renderPageVariants`, and renders again only the modules whose files changed since the last render (a page, a story, a module they import). `close()` stops it.

`renderPageVariants`, `renderPages` and `createPageRenderer` run a Vite of their own, with no config file. With `configFile` (the path of a Vite config, as the option of Vite), the markdown environment also has the plugins and the options of that config: the aliases and the plugins that the modules of the pages need, from the Vite config of the project, instead of repeating them in `plugins`.

```js
const renderer = await createPageRenderer({ root, components: './docs/.vitepress/blocks.ts', variants: { plain: null } });
const pages = await renderer.render({ button: 'src/button.mdx' });
```

#### `noExternal`

In dev, the packages loaded by the environment instead of Node, because they need its plugins (JSX, sub-imports, …) or a plugin replaces them. The packages of `blocks` always are. A build bundles every package with the pages, so the plugins apply to all of them; only native addons (`.node` files) are required from their path.

#### `plugins`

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

### VitePress

The pages of a [VitePress](https://vitepress.dev/) site: a page for every MDX page, with the stories mounted live, a page for every story, and a component that mounts them. For the page of a story with its controls and the accessibility check, and the sidebar, use [`vitepress-plugin-csf`](./vitepress-plugin-csf.md).

`renderPages` renders the markdown of the pages without writing it: a build of the `markdown` environment alone, with the blocks of the site (see [`components`](#components)), for example a `Canvas` that writes `<Story of="…" />` and a link to the page of the story. Without `@chialab/vite-plugin-cem`, `<ArgTypes>` writes nothing. A dynamic route of the site has a page for every MDX page and for every story of its `<Meta of>` (`buildIndex` of `@chialab/vite-plugin-csf/vite`):

```md
<!-- docs/components/[id].md -->
<!-- @content -->
```

```ts
// docs/components/[id].paths.ts
import { resolve } from 'node:path';
import csfPlugin, { buildIndex } from '@chialab/vite-plugin-csf/vite';
import { renderPages } from '@chialab/vite-plugin-csf/markdown';
import { normalizePath } from 'vite';

const root = resolve(import.meta.dirname, '../..');

export default {
    watch: ['../../src/**/*.mdx', '../../src/**/*.stories.ts'],
    async paths() {
        const { entries } = buildIndex(root, ['src/**/*.mdx']);
        const markdown = await renderPages({
            root,
            input: Object.fromEntries(
                entries.filter((entry) => entry.type === 'docs').map((entry) => [entry.id, entry.importPath.slice(1)])
            ),
            blocks: ['@storybook/addon-docs/blocks'],
            components: './docs/.vitepress/blocks.ts',
            plugins: [csfPlugin({ project: './.storybook/project.ts' })],
        });
        return entries.map((entry) => ({
            params: { id: entry.id },
            content:
                entry.type === 'docs'
                    ? markdown.get(normalizePath(resolve(root, entry.importPath.slice(1))))
                    : `---\nlayout: page\n---\n\n<StoryPage of="${entry.id}" name="${entry.name}" />\n`,
        }));
    },
};
```

The site has the plugin of the stories:

```ts
// docs/.vitepress/config.ts
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { defineConfig } from 'vitepress';

export default defineConfig({
    vite: {
        // The Vite root is the source folder of the site.
        plugins: [
            csfPlugin({
                project: '../.storybook/project.ts',
                docs: ['../src/**/*.mdx'],
            }),
        ],
    },
});
```

The config of VitePress is loaded without the plugins of the site: the theme imports the [index](#vite-plugin) and the project annotations, and has a `Story` component, which renders a story by its id with `findStory`:

```ts
// docs/.vitepress/theme/index.ts
import { project } from 'virtual:csf/project';
import { entries, importers } from 'virtual:csf/index';
import { findStory } from '@chialab/vite-plugin-csf';
import DefaultTheme from 'vitepress/theme';
import { defineComponent, h, onBeforeUnmount, onMounted, ref } from 'vue';

const Story = defineComponent({
    props: { of: { type: String, required: true } },
    setup(props) {
        const element = ref<HTMLElement>();
        let unmount: (() => Promise<void>) | undefined;
        onMounted(async () => {
            // Only in the browser.
            const story = await findStory(props.of, { entries, importers }, project);
            unmount = await story?.run({ canvasElement: element.value!, viewMode: 'docs', play: false });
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

### Blocks

| Block           | Markdown                                                                          |
| --------------- | --------------------------------------------------------------------------------- |
| `<Meta>`        | The front matter: title and category (from the title of the stories), tags, …     |
| `<Canvas>`      | The source of the story, after a `####` heading with its name                     |
| `<ArgTypes>`    | The API of the element: properties, states, attributes, methods, events, slots, … |
| Code groups     | `::: code-group` of VitePress: a `####` heading for every tab                     |
| Alerts          | `> [!NOTE]`, as they are                                                          |
| `<LinkTo>`      | Its label                                                                         |

The blocks read the modules of the other plugins of the config, which apply to the `markdown` environment too:

- `<Canvas>` writes the source of a story with the adapter of the project annotations of [project annotations](#project-annotations) (`virtual:csf/project`, the `project` option of the plugin). Without the plugin, the stories have no source.
- `<ArgTypes>` lists the properties reflected to an attribute that starts with `:` (like `:loading`, as a state of DNA can be) in a States section of their own, with their attribute: ``- **loading** `boolean` (attribute: `:loading`, default: `false`)``. They are not in the properties and the attributes.
- `<ArgTypes>` reads the elements from `virtual:custom-elements` of [vite-plugin-cem](./vite-plugin-cem#elements-in-the-pages), with its `sources` option. Without the plugin, the block writes nothing.

## Viewers

The modules that a viewer of the stories (the pages that show them, like [vitepress-plugin-csf](./vitepress-plugin-csf)) shares with the others:

| Module | What |
| --- | --- |
| `@chialab/vite-plugin-csf/config` | The configuration of what a viewer shows (`PreviewConfig`: order and tags of the navigation, viewports, color vision simulations, globals) and `PREVIEW_DEFAULTS`. The order, the tags and the globals are options of the plugin, shared by every viewer; a viewer adds its own options (its tools, the presets of the viewports and of the color visions), and how its tags look. |
| `@chialab/vite-plugin-csf/toc` | The navigation of the entries (`buildToc`): sections, components and their entries, the docs page first, in the configured `order`, without the entries with a hidden tag, or the ones that a search scores, the best first; and `compareTitles`, the order of two titles. |
| `@chialab/vite-plugin-csf/protocol` | The messages between the page of a viewer and the frame of a story (`csf:rendered`, `csf:axe-result`, `csf:resize`, `csf:update-args`, `csf:update-globals`, `csf:run-axe`), `isMessage`, `toCloneable`, and the URL of the frame (`previewUrl`, `withQuery`, `parseJsonObject`). |
| `@chialab/vite-plugin-csf/preview` | In the frame: `applyGlobals` (theme, language, direction, reduced motion), and how the docs show a story (`docsHeight`, `docsInline`, `docsAutoplay`). |
| `@chialab/vite-plugin-csf/elements` | The controls of the elements of [vite-plugin-cem](./vite-plugin-cem#elements-in-the-pages) for the composition of the stories (`loadArgTypes`, `withElementArgTypes`): it needs its `virtual:custom-elements`. |
