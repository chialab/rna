# @chialab/rna-bundler

## 0.19.4

### Patch Changes

- 45870ae: Widen the supported `esbuild` dependency range to include `^0.25.0`, `^0.26.0`, `^0.27.0` and `^0.28.0`, in addition to the versions already supported.
- Updated dependencies [4b2bef3]
  - @chialab/esbuild-plugin-html@0.19.2

## 0.19.3

### Patch Changes

- 563524a: Use `jsx` for `.js` extensions.

## 0.19.2

### Patch Changes

- 31ff247: Find tsconfig also for transform method.
- 3ac0772: Merge config loaders.
- Updated dependencies [3ac0772]
  - @chialab/rna-config-loader@0.19.2

## 0.19.1

### Patch Changes

- d3037b1: Add `exports` field to package.json
- Updated dependencies [d3037b1]
  - @chialab/esbuild-plugin-any-file@0.19.1
  - @chialab/esbuild-plugin-commonjs@0.19.1
  - @chialab/esbuild-plugin-meta-url@0.19.1
  - @chialab/esbuild-plugin-metadata@0.19.1
  - @chialab/esbuild-plugin-worker@0.19.1
  - @chialab/esbuild-plugin-html@0.19.1
  - @chialab/esbuild-plugin-env@0.19.1
  - @chialab/rna-config-loader@0.19.1
  - @chialab/esbuild-rna@0.19.1
  - @chialab/rna-logger@0.19.1

## 0.19.0

### Minor Changes

- 3e27c42: Upgrade esbuild to 0.21.x
- dfa2625: Migrate from sucrase to oxc parser.
- f53a437: Update esbuild to 0.20.x

### Patch Changes

- cc20230: Add support for mapped entrypoints like esbuild does.
- e9812e3: Update some dependencies.
- 1c56855: Update esbuild constraint.
- Updated dependencies [cc20230]
- Updated dependencies [e9812e3]
- Updated dependencies [60e95b1]
- Updated dependencies [3e27c42]
- Updated dependencies [dfa2625]
- Updated dependencies [048fb10]
- Updated dependencies [b190cf1]
- Updated dependencies [a5ef23d]
- Updated dependencies [f53a437]
- Updated dependencies [b37143c]
- Updated dependencies [475a487]
- Updated dependencies [a5ef23d]
  - @chialab/rna-config-loader@0.19.0
  - @chialab/esbuild-plugin-meta-url@0.19.0
  - @chialab/esbuild-plugin-metadata@0.19.0
  - @chialab/esbuild-plugin-html@0.19.0
  - @chialab/esbuild-plugin-env@0.19.0
  - @chialab/esbuild-rna@0.19.0
  - @chialab/esbuild-plugin-commonjs@0.19.0
  - @chialab/esbuild-plugin-worker@0.19.0
  - @chialab/rna-logger@0.19.0
  - @chialab/esbuild-plugin-any-file@0.19.0

## 0.19.0-beta.3

### Patch Changes

- cc20230: Add support for mapped entrypoints like esbuild does.
- 1c56855: Update esbuild constraint.
- Updated dependencies [cc20230]
- Updated dependencies [60e95b1]
- Updated dependencies [048fb10]
- Updated dependencies [475a487]
  - @chialab/rna-config-loader@0.19.0-beta.1
  - @chialab/esbuild-plugin-commonjs@0.19.0-beta.2
  - @chialab/esbuild-plugin-html@0.19.0-beta.4

## 0.19.0-beta.2

### Patch Changes

- e9812e3: Update some dependencies.
- Updated dependencies [e9812e3]
  - @chialab/esbuild-plugin-meta-url@0.19.0-beta.2
  - @chialab/esbuild-plugin-metadata@0.19.0-beta.2
  - @chialab/esbuild-plugin-html@0.19.0-beta.2
  - @chialab/esbuild-plugin-env@0.19.0-beta.2
  - @chialab/esbuild-rna@0.19.0-beta.2

## 0.19.0-beta.1

### Minor Changes

- 3e27c42: Upgrade esbuild to 0.21.x

### Patch Changes

- Updated dependencies [3e27c42]
- Updated dependencies [b190cf1]
  - @chialab/esbuild-plugin-commonjs@0.19.0-beta.1
  - @chialab/esbuild-plugin-meta-url@0.19.0-beta.1
  - @chialab/esbuild-plugin-metadata@0.19.0-beta.1
  - @chialab/esbuild-plugin-html@0.19.0-beta.1
  - @chialab/esbuild-plugin-env@0.19.0-beta.1
  - @chialab/esbuild-rna@0.19.0-beta.1

## 0.19.0-beta.0

### Minor Changes

- dfa2625: Migrate from sucrase to oxc parser.
- f53a437: Update esbuild to 0.20.x

### Patch Changes

- Updated dependencies [dfa2625]
- Updated dependencies [f53a437]
  - @chialab/esbuild-plugin-meta-url@0.19.0-beta.0
  - @chialab/esbuild-plugin-worker@0.19.0-beta.0
  - @chialab/esbuild-plugin-html@0.19.0-beta.0
  - @chialab/rna-logger@0.19.0-beta.0
  - @chialab/esbuild-plugin-any-file@0.19.0-beta.0
  - @chialab/esbuild-plugin-commonjs@0.19.0-beta.0
  - @chialab/esbuild-plugin-env@0.19.0-beta.0
  - @chialab/esbuild-plugin-metadata@0.19.0-beta.0
  - @chialab/esbuild-rna@0.19.0-beta.0
  - @chialab/rna-config-loader@0.19.0-beta.0

## 0.18.1

### Patch Changes

- a626250: Pass `tsconfig` and `tsconfigRaw` config.

## 0.18.0

### Minor Changes

- 9c0cad1: Bump to v0.18.0

### Patch Changes

- 1964b41: Set up required NodeJS version to 18.
- b46792d: Refactored CLI commands.
- b7deb0d: Remove unwebpack plugin from default plugins
- 7aa2351: Update esbuild and other dependencies.
- Updated dependencies [9c0cad1]
- Updated dependencies [1964b41]
- Updated dependencies [b46792d]
- Updated dependencies [7aa2351]
  - @chialab/esbuild-plugin-any-file@0.18.0
  - @chialab/esbuild-plugin-commonjs@0.18.0
  - @chialab/esbuild-plugin-env@0.18.0
  - @chialab/esbuild-plugin-html@0.18.0
  - @chialab/esbuild-plugin-meta-url@0.18.0
  - @chialab/esbuild-plugin-worker@0.18.0
  - @chialab/esbuild-rna@0.18.0
  - @chialab/rna-config-loader@0.18.0
  - @chialab/rna-logger@0.18.0
  - @chialab/esbuild-plugin-metadata@0.18.1

## 0.18.0-alpha.1

### Patch Changes

- Update esbuild and other dependencies.
- Updated dependencies [5f0f3c9]
- Updated dependencies
  - @chialab/rna-config-loader@0.18.0-alpha.1
  - @chialab/esbuild-plugin-any-file@0.18.0-alpha.1
  - @chialab/esbuild-plugin-commonjs@0.18.0-alpha.1
  - @chialab/esbuild-plugin-meta-url@0.18.0-alpha.1
  - @chialab/esbuild-plugin-metadata@0.18.1-alpha.0
  - @chialab/esbuild-plugin-worker@0.18.0-alpha.1
  - @chialab/esbuild-plugin-html@0.18.0-alpha.1
  - @chialab/esbuild-plugin-env@0.18.0-alpha.1
  - @chialab/esbuild-rna@0.18.0-alpha.1
  - @chialab/rna-logger@0.18.0-alpha.1

## 0.18.0-alpha.0

### Minor Changes

- 6457004: Bump to v0.18.0

### Patch Changes

- 9338ba1: Remove CSS import plugin from default plugins
- d53a73a: Remove unwebpack plugin from default plugins
- Updated dependencies [6457004]
- Updated dependencies [acf3afd]
  - @chialab/esbuild-plugin-any-file@0.18.0-alpha.0
  - @chialab/esbuild-plugin-commonjs@0.18.0-alpha.0
  - @chialab/esbuild-plugin-css-import@0.18.0-alpha.0
  - @chialab/esbuild-plugin-env@0.18.0-alpha.0
  - @chialab/esbuild-plugin-html@0.18.0-alpha.0
  - @chialab/esbuild-plugin-meta-url@0.18.0-alpha.0
  - @chialab/esbuild-plugin-worker@0.18.0-alpha.0
  - @chialab/esbuild-rna@0.18.0-alpha.0
  - @chialab/rna-config-loader@0.18.0-alpha.0
  - @chialab/rna-logger@0.18.0-alpha.0

## 0.17.6

### Patch Changes

- 5719f7d2: Correctly serve temp bundled files

## 0.17.5

### Patch Changes

- 66e7c089: Logger theme
- Updated dependencies [66e7c089]
  - @chialab/rna-logger@0.17.1

## 0.17.4

### Patch Changes

- 5408c57: Handle custom `module` condition.

## 0.17.3

### Patch Changes

- 90f3b25: Improve HMR
- Updated dependencies [90f3b25]
  - @chialab/esbuild-plugin-commonjs@0.17.1
  - @chialab/esbuild-plugin-meta-url@0.17.1
  - @chialab/esbuild-plugin-unwebpack@0.17.1
  - @chialab/esbuild-plugin-worker@0.17.2

## 0.17.2

### Patch Changes

- Fix worker chunk generation
- Updated dependencies
  - @chialab/esbuild-plugin-external@0.17.1
  - @chialab/esbuild-plugin-worker@0.17.1
  - @chialab/esbuild-rna@0.17.1

## 0.17.1

### Patch Changes

- Fix versioning
- Updated dependencies
  - @chialab/esbuild-plugin-postcss@0.17.1

## 0.17.0

### Minor Changes

- f975706: Move to esbuild 0.15

### Patch Changes

- Updated dependencies [f975706]
  - @chialab/esbuild-plugin-alias@0.17.0
  - @chialab/esbuild-plugin-any-file@0.17.0
  - @chialab/esbuild-plugin-commonjs@0.17.0
  - @chialab/esbuild-plugin-css-import@0.17.0
  - @chialab/esbuild-plugin-define-this@0.17.0
  - @chialab/esbuild-plugin-env@0.17.0
  - @chialab/esbuild-plugin-external@0.17.0
  - @chialab/esbuild-plugin-html@0.17.0
  - @chialab/esbuild-plugin-meta-url@0.17.0
  - @chialab/esbuild-plugin-postcss@0.17.0
  - @chialab/esbuild-plugin-unwebpack@0.17.0
  - @chialab/esbuild-plugin-worker@0.17.0
  - @chialab/esbuild-rna@0.17.0
  - @chialab/rna-config-loader@0.17.0
  - @chialab/rna-logger@0.17.0

## 0.16.2

### Patch Changes

- 9e0d655: Fix jsx importer loader order

## 0.16.1

### Patch Changes

- 2bf9f7d: Use user agent to detect target in RNA plugin
- Updated dependencies [2bf9f7d]
  - @chialab/rna-config-loader@0.16.1

## 0.16.0

### Minor Changes

- 02aac0b: Release 0.16.0

### Patch Changes

- Updated dependencies [02aac0b]
  - @chialab/esbuild-plugin-html@0.16.0
  - @chialab/esbuild-plugin-meta-url@0.16.0
  - @chialab/esbuild-plugin-worker@0.16.0
  - @chialab/esbuild-rna@0.16.0
  - @chialab/esbuild-plugin-alias@0.16.0
  - @chialab/esbuild-plugin-any-file@0.16.0
  - @chialab/esbuild-plugin-commonjs@0.16.0
  - @chialab/esbuild-plugin-css-import@0.16.0
  - @chialab/esbuild-plugin-define-this@0.16.0
  - @chialab/esbuild-plugin-env@0.16.0
  - @chialab/esbuild-plugin-external@0.16.0
  - @chialab/esbuild-plugin-jsx-import@0.16.0
  - @chialab/esbuild-plugin-postcss@0.16.0
  - @chialab/esbuild-plugin-unwebpack@0.16.0
  - @chialab/rna-config-loader@0.16.0
  - @chialab/rna-logger@0.16.0
