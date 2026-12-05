# vite-plugin-hmr-dna

Hot module replacement for [DNA](https://chialab.github.io/dna/) components and [Vite](https://vite.dev/).

## Install

::: code-group

```sh[npm]
npm i -D @chialab/vite-plugin-hmr-dna
```

```sh[yarn]
yarn add -D @chialab/vite-plugin-hmr-dna
```

```sh[pnpm]
pnpm add -D @chialab/vite-plugin-hmr-dna
```

:::

The runtime requires `@chialab/dna` 4.7 or later.

## Usage

Add the plugin to your Vite config:

::: code-group

```ts[vite.config.ts]
import { hmrPlugin } from '@chialab/vite-plugin-hmr-dna';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    hmrPlugin(),
  ],
});
```

:::

The plugin only applies to the dev server: builds, previews and Vitest runs are not changed.

### Options

| Option    | Type            | Default                  | Description                                 |
| --------- | --------------- | ------------------------ | ------------------------------------------- |
| `include` | `FilterPattern` | `/\.[cm]?[jt]sx?$/`      | Files to inject the hot replacement in.     |
| `exclude` | `FilterPattern` | `/[\\/]node_modules[\\/]/` | Files to exclude.                           |

## How it works

The plugin injects the `@chialab/hmr-dna` runtime in every module which defines a DNA component, and makes the module accept its own updates. When the module is evaluated again, the runtime intercepts the new definition of the component:

- the custom element keeps its original registration, and the constructors of every version create instances of the latest definition;
- live instances keep their property values, while properties added by the new definition are initialized from their attribute, initializer, default value or class field, and removed properties are dropped;
- listeners and property observers of the previous definition are replaced with the new ones, while listeners and observers added at runtime are kept;
- instances re-render, together with the instances of components which extend the updated one;
- the `<style>` elements created for the global styles of the previous definition are replaced, and the ones created for a `CSSStyleSheet` are updated whenever the stylesheet changes (for example when a CSS module is hot replaced).

After each update, a `dna-hmr-update` event is dispatched on the document, with the component name and the updated instances in its `detail`:

```ts
import { HOT_UPDATE_EVENT } from '@chialab/hmr-dna';

document.addEventListener(HOT_UPDATE_EVENT, (event) => {
    const { name, instances } = (event as CustomEvent).detail;
});
```

### Limitations

- Attributes observed by the new definition are observed with a `MutationObserver`, since the browser only reads `observedAttributes` once.
- A component which extends an updated component keeps the listeners and properties it inherited when it was defined, while it uses the new methods and render.
- Plain custom elements (not DNA components) cannot be defined twice: the page must be reloaded.
