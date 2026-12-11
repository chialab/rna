---
"@chialab/workbench": patch
---

The MDX pages are compiled with the processor of `@mdx-js/mdx`, which the workbench already used, instead of
`@mdx-js/rollup`: one dependency less. The pages compile as before, with the development JSX runtime in dev.
