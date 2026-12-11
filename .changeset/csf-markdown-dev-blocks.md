---
"@chialab/vite-plugin-csf": patch
---

In dev, the markdown of an MDX page that imports its blocks from an installed package (such as
`@chialab/vitepress-plugin-csf/blocks`) failed: Vite left the import to Node, which loaded the blocks of the package instead of the
markdown ones. The packages of `blocks` are now loaded by the markdown environment, as in a build.
