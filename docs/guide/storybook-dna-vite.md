# Storybook for DNA components

This guide provides instructions on how to set up [Storybook](https://storybook.js.org/) for [DNA](https://chialab.github.io/dna/) components in a [Vite](https://vite.dev/) project. Storybook is a powerful tool for developing and testing UI components in isolation, and it can be easily integrated with DNA components to enhance your development workflow.

## Install

::: code-group

```sh[npm]
npm i -D storybook @chialab/storybook-dna-vite
```

```sh[yarn]
yarn add -D storybook @chialab/storybook-dna-vite
```

```sh[pnpm]
pnpm add -D storybook @chialab/storybook-dna-vite
```

:::

## Usage

Please refer to the [Storybook documentation](https://storybook.js.org/docs/get-started/install) for general installation and setup instructions. Once you have it is installed, you can configure Storybook to use the `@chialab/storybook-dna-vite` framework by creating a `.storybook/main.js` file with the following content:

::: code-group

```ts[.storybook/main.js]
export default {
    framework: {
        name: '@chialab/storybook-dna-vite',
        options: {},
    },
    docs: {
        autodocs: 'tag',
    },
};
```

:::

::: warning
`@chialab/storybook-dna-vite` and `@chialab/storybook-dna` v11 require Storybook 11. Use the previous major for Storybook 10.
:::

## Writing stories

Both [CSF 3](https://storybook.js.org/docs/api/csf) and [CSF Factories (CSF 4)](https://storybook.js.org/docs/api/csf/csf-next) stories are supported, even in the same project.

### CSF 3

Export a default `Meta` and a `StoryObj` for each story:

::: code-group

```ts[my-element.stories.ts]
import type { Meta, StoryObj } from '@chialab/storybook-dna';
import './my-element.js';

const meta: Meta = {
    component: 'my-element',
    args: { label: 'Hello' },
};

export default meta;

export const Default: StoryObj = {};
```

:::

### CSF Factories (CSF 4)

Create the preview with `definePreview` and use it to define the meta and the stories. Import `definePreview` from `@chialab/storybook-dna`: the `@chialab/storybook-dna-vite` entrypoint also contains Node.js code (the Vite plugins) and must not end up in the browser bundle.

::: code-group

```ts[.storybook/preview.ts]
import { definePreview } from '@chialab/storybook-dna';

export default definePreview({
    addons: [],
    parameters: {
        layout: 'centered',
    },
});
```

```ts[my-element.stories.ts]
import preview from '../.storybook/preview.js';
import './my-element.js';

const meta = preview.meta({
    component: 'my-element',
    args: { label: 'Hello' },
});

export const Default = meta.story();

export const Disabled = meta.story({
    args: { disabled: true },
});
```

:::

With CSF Factories, Storybook does not pick up the addons from `main.ts` automatically: list them in `addons`, for example `addons: [addonDocs()]` with `import addonDocs from '@storybook/addon-docs'`.

The `args` are inferred from the properties of the custom element registered in `HTMLElementTagNameMap`.

## Custom Elements Manifest

The docs of a component (description, properties, attributes, events, slots, CSS properties and parts) come from its [Custom Elements Manifest](https://github.com/webcomponents/custom-elements-manifest). Provide the manifest files with the `customElementsManifest` framework option: paths or globs, relative to the `.storybook` directory.

::: code-group

```ts[.storybook/main.ts]
export default {
    framework: {
        name: '@chialab/storybook-dna-vite',
        options: {
            customElementsManifest: ['../packages/*/dist/custom-elements.json'],
        },
    },
};
```

:::

When the option is omitted, the `customElements` field of the closest `package.json` is used:

::: code-group

```json[package.json]
{
    "customElements": "dist/custom-elements.json"
}
```

:::

Manifest files can be generated with [`@chialab/vite-plugin-cem`](https://github.com/chialab/rna/tree/main/packages/vite-plugin-cem). They are read when Storybook starts, and the preview is reloaded when they change during development.

The custom elements that no manifest file declares are analyzed from their sources, so the docs keep working during development without building the manifest. When a tag is declared by both, the manifest file wins.

::: warning
`setCustomElementsManifest()` is no longer exported. Use the `customElementsManifest` option.
:::
