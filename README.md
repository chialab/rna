# RNA

Build tools for Web Components.

[![NPM](https://img.shields.io/npm/v/@chialab/rna.svg)](https://www.npmjs.com/package/@chialab/rna)

## Features

RNA is a collection of plugins and tools for web bundlers and dev servers, such as [vite](https://vite.dev/) and [esbuild](https://esbuild.github.io/). We distribute these plugins as open-source NPM packages, so they can be easily integrated into any JavaScript or TypeScript project.

While the project focuses on supporting the development of Web Components, many of the plugins and tools are also useful for more general web projects, encouraging the adoption of modern web features and improving the development workflow.

### Analyzer

Analyze components and libraries to extract metadata, with [`@chialab/cem-analyzer`](https://github.com/chialab/rna/tree/main/packages/cem-analyzer) and [`@chialab/vite-plugin-cem`](https://github.com/chialab/rna/tree/main/packages/vite-plugin-cem), which generate a Custom Elements Manifest.

### Vite plugins

Use standard web features and adopt modern practices and technologies: constructable CSS modules, isolated declarations, Web Workers, CommonJS and Component Story Format.

### Vitest plugins

Optimize components and frontend testing with accessibility matchers, visual regression of stories and a BrowserStack provider.

### DNA tools

Storybook, HMR and more tools to optimize the development experience when using [DNA](https://github.com/chialab/dna) components.

### Esbuild plugins

Distribute components and libraries with fast builds: HTML, CSS, workers, metadata, virtual modules and more.

## Get the library

Install the packages you need via NPM. For example, the Vite plugin for constructable CSS modules:

```
npm i -D @chialab/vite-plugin-css-modules
```

```
yarn add -D @chialab/vite-plugin-css-modules
```

```
pnpm add -D @chialab/vite-plugin-css-modules
```

## Usage

```ts
import cssModules from '@chialab/vite-plugin-css-modules';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [cssModules()],
});
```

Read the [documentation](https://chialab.github.io/rna/) for the full list of packages and their options.

## Packages

| Package                                                                                         | Description                                                                          |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [`@chialab/rna`](packages/rna)                                                                  | A bundler, a server and a test runner for modern modules and applications.           |
| [`@chialab/rna-bundler`](packages/rna-bundler)                                                  | A JavaScript, CSS and HTML bundler based on esbuild.                                 |
| [`@chialab/rna-dev-server`](packages/rna-dev-server)                                            | A webapp server based on Web Dev Server.                                             |
| [`@chialab/cem-analyzer`](packages/cem-analyzer)                                                | Custom Elements Manifest analyzer and generator.                                     |
| [`@chialab/vite-plugin-cem`](packages/vite-plugin-cem)                                          | Generate a Custom Elements Manifest with Vite, in builds and in dev.                 |
| [`@chialab/vite-plugin-commonjs`](packages/vite-plugin-commonjs)                                | Support for dynamic commonjs transformation in Vite dev server.                      |
| [`@chialab/vite-plugin-csf`](packages/vite-plugin-csf)                                          | Component Story Format for any renderer, as Vite modules.                            |
| [`@chialab/vite-plugin-css-modules`](packages/vite-plugin-css-modules)                          | Vite plugin to support constructable CSS modules via JavaScript imports.             |
| [`@chialab/vite-plugin-hmr-dna`](packages/vite-plugin-hmr-dna)                                  | Hot module replacement for DNA components and Vite.                                  |
| [`@chialab/vite-plugin-isolated-decl`](packages/vite-plugin-isolated-decl)                      | Vite plugin to generate isolated declaration files for TypeScript sources.           |
| [`@chialab/vite-plugin-worker-proxy`](packages/vite-plugin-worker-proxy)                        | Avoid DOMException while importing Web Workers from a different origin.              |
| [`@chialab/vitepress-plugin-csf`](packages/vitepress-plugin-csf)                                | Navigate CSF stories and MDX docs of web components as pages of a VitePress site.    |
| [`@chialab/vitest-axe`](packages/vitest-axe)                                                    | Axe matchers for Vitest.                                                             |
| [`@chialab/vitest-csf-visual-regression`](packages/vitest-csf-visual-regression)                | A Vitest plugin to perform visual regression testing on CSF stories.                 |
| [`@chialab/vitest-provider-browserstack`](packages/vitest-provider-browserstack)                | A BrowserStack provider for Vitest browser runner.                                   |
| [`@chialab/storybook-dna`](packages/storybook-dna)                                              | The library used to render Storybook stories with DNA.                               |
| [`@chialab/storybook-dna-vite`](packages/storybook-dna-vite)                                    | Storybook for DNA and Vite.                                                          |
| [`@chialab/hmr-dna`](packages/hmr-dna)                                                          | Hot module replacement library for DNA components.                                   |
| [`@chialab/esbuild-rna`](packages/esbuild-rna)                                                  | A framework for esbuild plugins with transform and emit capabilities.                |
| [`@chialab/esbuild-plugin-html`](packages/esbuild-plugin-html)                                  | A HTML loader plugin for esbuild.                                                    |
| [`@chialab/esbuild-plugin-worker`](packages/esbuild-plugin-worker)                              | A plugin for esbuild that collects and transpiles Web Workers.                       |
| [`@chialab/esbuild-plugin-postcss`](packages/esbuild-plugin-postcss)                            | A CSS loader plugin for esbuild that uses postcss as preprocessor.                   |
| [`@chialab/esbuild-plugin-lightningcss`](packages/esbuild-plugin-lightningcss)                  | A CSS loader plugin for esbuild that uses Lightning CSS as preprocessor.             |
| [`@chialab/esbuild-plugin-commonjs`](packages/esbuild-plugin-commonjs)                          | A commonjs to esm converter for esbuild.                                             |

Other plugins for esbuild, PostCSS and the Web Dev Server live in the [`packages`](packages) folder.

## Development

[![Build status](https://github.com/chialab/rna/workflows/Main/badge.svg)](https://github.com/chialab/rna/actions?query=workflow%3AMain)

### Build

Install the dependencies and run the `build` script:

```
pnpm install
```

```
pnpm build
```

### Test

Run the `test` script:

```
pnpm test
```

---

## License

**RNA** is released under the [MIT](https://github.com/chialab/rna/blob/main/LICENSE) license.
