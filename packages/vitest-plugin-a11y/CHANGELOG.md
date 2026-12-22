# @chialab/vitest-plugin-a11y

## 0.1.0

### Minor Changes

- 30204de: New package: a Vitest plugin to test the accessibility criteria of a page in browser tests, on the accessibility tree of
  Chromium. The client (`@chialab/vitest-plugin-a11y/client`) exports `criterion`, with `criterion.fails` for the known
  failures and `criterion.todo` for what is not tested yet, the commands of a user (`press`, `type`, `click`), and what
  reads the page as the browser exposes it to the assistive technologies (`focused`, `find`, `findAll`, `readPage`,
  `announcements`). The reporter (`@chialab/vitest-plugin-a11y/reporter`) keeps a table of the outcomes in the docs.
