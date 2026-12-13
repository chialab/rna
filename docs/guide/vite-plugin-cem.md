# vite-plugin-cem

Generate a [Custom Elements Manifest](https://github.com/webcomponents/custom-elements-manifest) with [Vite](https://vite.dev/).

It generates a manifest by analyzing the source code of your project, extracting information about custom elements, their properties, methods, events, and slot, and outputs a bundled JSON file. With [`sources`](#sources), it also analyzes the sources in dev and gives the manifest to the pages, [one element at a time](#elements-in-the-pages), and to other plugins.

## Install

::: code-group

```sh[npm]
npm i -D @chialab/vite-plugin-cem
```

```sh[yarn]
yarn add -D @chialab/vite-plugin-cem
```

```sh[pnpm]
pnpm add -D @chialab/vite-plugin-cem
```

:::

## Configuration

Add the plugin to your Vite config:

::: code-group

```ts[vite.config.ts]
import cemPlugin from '@chialab/vite-plugin-cem';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    cemPlugin(),
  ],
});
```

:::

### Framework analysis

By default the plugin performs a framework-agnostic analysis of your source files. To extract framework-specific metadata (decorators, mixins, inheritance, custom JSDoc tags, …) you need to pass the relevant analyzer plugins through the [`plugins`](#plugins) option.

[`@chialab/cem-analyzer`](./cem-analyzer) ships ready-to-use plugin presets for [DNA](https://chialab.github.io/dna/) and [Lit](https://lit.dev/):

::: code-group

```ts[Lit]
import { litPlugins } from '@chialab/cem-analyzer';
import cemPlugin from '@chialab/vite-plugin-cem';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    cemPlugin({
      plugins: [...litPlugins],
    }),
  ],
});
```

```ts[DNA]
import { dnaPlugins } from '@chialab/cem-analyzer';
import cemPlugin from '@chialab/vite-plugin-cem';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    cemPlugin({
      plugins: [...dnaPlugins],
    }),
  ],
});
```

:::

### Options

#### `include` and `exclude`

Type: `string | RegExp | (string | RegExp)[]`  
Default: `/\.(j|t)sx?$/`

Specify which files to analyze (or not) using glob patterns or regular expressions. By default, all JS and TS files are included.

#### `plugins`

Type: `Plugin[]`  
Default: `[]`

A list of [`@chialab/cem-analyzer`](./cem-analyzer) plugins to run during the analysis. Use this option to enable framework-specific analysis, such as the `dnaPlugins` and `litPlugins` presets. See [Framework analysis](#framework-analysis) for an example.

#### `fileName`

Type: `string | false`  
Default: `custom-elements.json`

The name of the generated manifest file. The manifest is emitted as a Vite asset, so it will be available in the `dist` folder after the build. Set it to `false` to emit no file, for example when the manifest is only used by the pages ([`virtual:custom-elements`](#elements-in-the-pages)).

#### `modulePath`

Type: `string | Record<string, string> | ({ fileName: string }) => string`  
Default: `undefined`

Replaces the `path` field of a Custom Elements Manifest module with the provided value. If a string is provided, it will be used for all modules. If an object is provided, the key will be matched against the module path and the value will be used if a match is found. If a function is provided, it will be called with the original module path and should return the new module path.

The files with the same module path are analyzed together, as one module (for example, the files of a package). With [`sources`](#sources), the function gets an object with the `fileName` only: the files are grouped before they are parsed.

#### `moduleReadme`

Type: `string | ((manifest: Package) => string | null | void)`  
Default: `undefined`

Sets the `readme` field of the generated manifest. If a string is provided, it will be used as-is. If a function is provided, it will be called with the generated manifest and should return the README content (return a falsy value to leave it unset).

#### `thirdPartyManifests`

Type: `Package[]`  
Default: `[]`

List of third-party packages to use to apply inheritance and mixins in the generated Custom Elements Manifest.

## Analysis on demand

### `sources`

Type: `string[]`  
Default: `undefined`

Globs of the source files to analyze, relative to [`root`](#root). With `sources`, the plugin does not read the files of the build (`include` and `exclude` are ignored): it analyzes the sources on demand, in dev and in builds, one module at a time and once per plugin: every environment of the config shares the analysis, and the plugins that need the manifest read it from the `api` of this plugin. The data of an element comes from its module and from the modules it imports, so a dev server does not analyze all the sources when it starts. A change of a source in dev discards the analysis.

The emitted manifest (see [`fileName`](#filename)) is the one of all the sources. Other plugins get it from the `api` of the plugin:

```ts
const cem = config.plugins.find((plugin) => plugin.name === 'vite-plugin-cem');
const manifest = await cem.api.manifest();
```

### `root`

Type: `string`  
Default: the Vite root

With `sources`, the folder of their globs. Set it in a config that other configs extend with another root: the one of a [VitePress](./vitepress-plugin-csf.md) site is its source folder.

### `entrypoint`

Type: `RegExp`  
Default: `/\/index\.[cm]?[jt]sx?$/`

The entrypoint of a module, the file that the analyzer reads first (it re-exports the public API): the exports of the
module are its exports. The other files follow in the order of their paths, with `sources` and in a build of the files
of the bundle alike.

### `filter`

Type: `(fileName: string, code: string) => boolean`  
Default: `undefined`

With `sources`: which of the source files to analyze. For example, only the entrypoints and the files that declare a class.

### `tagNames`

Type: `(code: string) => string[]`  
Default: the names in `@customElement('…')`, `customElements.define('…')` and `define('…')`

With `sources`: the tag names that a source file defines, read from its text without analyzing it. It tells which module to analyze for an element.

## Elements in the pages

With `sources`, the pages import the manifest one element at a time from `virtual:custom-elements`: it exports the tag names (`keys`) and `load(tag)`, which imports the manifest of an element. Every element is a module of its own (`virtual:custom-elements/<tag>`), so a page downloads only the elements it uses. The manifest of an element has its module only, with the declaration of the element (and the members it inherits) and its definition: the functions that take a manifest work on it as they are.

Add `@chialab/vite-plugin-cem/client` to the `types` of the `tsconfig.json` for the types of the modules.

::: code-group

```ts[vite.config.ts]
import { dnaPlugins } from '@chialab/cem-analyzer';
import cemPlugin from '@chialab/vite-plugin-cem';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    cemPlugin({
      plugins: [...dnaPlugins],
      sources: ['src/**/*.ts'],
      fileName: false,
    }),
  ],
});
```

```ts[app.ts]
import { load } from 'virtual:custom-elements';

const manifest = await load('my-button');
const declaration = manifest?.modules[0].declarations?.[0];
```

:::

### Loaded elements

`loaded(tag)` gives at once the manifest of an element already loaded, `undefined` otherwise: for code that cannot await, such as a function that writes the source of a story. `load` keeps the manifests it loads.

In the server environments (`consumer: 'server'`, for example the markdown of the docs), the modules load the manifests of their elements: a module that defines elements of the sources, or imports a module of the sources, imports the manifests of the elements of those modules (`virtual:custom-elements/<tag>?register`). Once a page imported an element, `loaded` gives its manifest. The importers load them too, so the manifests stay in a build that leaves out the module of an element imported only for its definition (for example a module without side effects). The browser loads a manifest only when it asks for it.

```ts
import { loaded } from 'virtual:custom-elements';
import './my-button.ts';

// In a server environment: the module of the element loaded its manifest.
const manifest = loaded('my-button');
```
