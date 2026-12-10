# vite-plugin-csf

[Component Story Format](https://storybook.js.org/docs/api/csf) for any renderer, with [Vite](https://vite.dev/): the types and the composition of the stories, their static index and their project annotations as Vite modules.

It has no DOM and no framework: how a story renders is the `adapter` of the project annotations. The stories are plain CSF 3 modules (a default export with the meta, a named export per story), so they keep working with the tools that read CSF.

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

## Vite plugin

```ts[vite.config.ts]
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        csfPlugin({
            stories: ['src/**/*.stories.{ts,tsx}'],
            project: './.stories/project.ts',
        }),
    ],
});
```

The plugin gives the pages two modules (add `@chialab/vite-plugin-csf/client` to the `types` of the `tsconfig.json` for their types):

- `virtual:csf/index`: the static index of the stories, read from their sources without running them (`entries`), a lazy `import()` of each stories module (`importers`) and of the source code of its stories (`sources`). A change of the stories updates it in dev. The `title`, `id`, `name` and `tags` must be static: literals, or constants of the module. The stories are the named exports of the module, but the meta: the exports of other modules (`export { Story } from './other.stories'`) are not read.
- `virtual:csf/project`: the project annotations (`project`).

Other plugins get the index from the `api` of the plugin (`CSF_PLUGIN` is its name). The plugins that make their own modules of an index can use the helpers of `@chialab/vite-plugin-csf/vite`: `parseCsf` and `toImportPath` to read the stories modules, `literal` to write a value in the code of a module (`JSON.stringify`, safe in a `<script>`), and `createIndexWatcher` to invalidate the module in every environment and reload the pages when a change of a file changes its entries.

### Options

#### `stories`

Type: `string[]`

Globs of the stories modules, relative to the Vite root.

#### `project`

Type: `string`

The module whose default export are the project annotations. Without it, `virtual:csf/project` has empty annotations: the pages that only read the stories (the markdown of the docs) work, but a story cannot be rendered without an adapter.

## A story in any page

`@chialab/vite-plugin-csf/page` shows a story in a page of an app built with the plugin (a documentation site, a test page, …): `loadStory(id)` finds the story in the index, imports and composes it; `mountStory(id, element)` also renders it with the adapter and returns its source and a cleanup function. `findStory` and `mountStoryOf` of the main export do the same with a given index and project annotations; the `onImport` option of `findStory` is called with the stories module before its stories are composed, to load what the composition needs (the argTypes of its component).

```ts
import { mountStory } from '@chialab/vite-plugin-csf/page';

const { source, unmount } = await mountStory('forms-button--primary', document.getElementById('preview'));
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

Both take a whole manifest or the manifest of one element: with [`virtual:custom-elements`](./vite-plugin-cem#elements-in-the-pages) of vite-plugin-cem, a page loads only the elements it shows.

```ts
import { buildArgTypesIndex } from '@chialab/vite-plugin-csf/cem';
import { load } from 'virtual:custom-elements';

const manifest = await load('dna-button');
const argTypes = manifest ? buildArgTypesIndex(manifest)['dna-button'] : undefined;
```
