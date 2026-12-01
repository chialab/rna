# @chialab/vitest-csf-visual-regression

## 4.0.3

### Patch Changes

- 896d77b: Declare the missing `vite` peer dependency (`^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0`), matching the `vite` APIs and types these plugins already use. `@chialab/vitest-csf-visual-regression` also gained a `vitest` (`^4.0.0`) peer dependency for the same reason.
- 8cf48f2: Widen the supported `vitest` range to include `^5.0.0`, in addition to the versions already supported: the `vitest` peer dependency of `@chialab/vitest-axe` and `@chialab/vitest-csf-visual-regression`, and the `@vitest/browser-webdriverio` dependency of `@chialab/vitest-provider-browserstack`.

## 4.0.2

### Patch Changes

- 5463f02: Update magic-string to v1.

## 4.0.1

### Patch Changes

- d3037b1: Add `exports` field to package.json

## 4.0.0

### Major Changes

- 815df4d: First release.
