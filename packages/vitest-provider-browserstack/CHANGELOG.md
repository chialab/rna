# @chialab/vitest-provider-browserstack

## 4.1.2

### Patch Changes

- 320b35a: Fix the provider with Vitest 5. The tunnel stays open until Vitest is closed: Vitest 5 closes the provider of each instance as soon as its tests are done, so the first one closed the tunnel of all the others, which failed with "local testing through BrowserStack is not connected". The page opened by the provider can be resized: tests failed with "The browser has no open pages". With Vitest 5, set the host and the port of the server in `test.api`, since `test.browser.api` is ignored.

## 4.1.1

### Patch Changes

- 8cf48f2: Widen the supported `vitest` range to include `^5.0.0`, in addition to the versions already supported: the `vitest` peer dependency of `@chialab/vitest-axe` and `@chialab/vitest-csf-visual-regression`, and the `@vitest/browser-webdriverio` dependency of `@chialab/vitest-provider-browserstack`.

## 4.1.0

### Minor Changes

- 772e4fd: Report test results as the BrowserStack session status, free the concurrency slot as soon as each instance's tests finish, and let build/project names be set explicitly via `createBrowserStackProvider(data, options)`.

## 4.0.1

### Patch Changes

- d3037b1: Add `exports` field to package.json

## 4.0.0

### Major Changes

- 76f2e32: Update support to vitest 4.

## 0.19.1

### Patch Changes

- b49f241: Improve support for vitest 3.

## 0.19.0

### Minor Changes

- 1b45e36: Extend vitest webdriver provider.
- dfa2625: Migrate from sucrase to oxc parser.
- f7c7e6b: Add support for vitest 2.x

## 0.19.0-beta.2

### Minor Changes

- 1b45e36: Extend vitest webdriver provider.

## 0.19.0-beta.1

### Minor Changes

- f7c7e6b: Add support for vitest 2.x

## 0.19.0-beta.0

### Minor Changes

- dfa2625: Migrate from sucrase to oxc parser.

## 0.18.1

### Patch Changes

- ccd704a: First release
