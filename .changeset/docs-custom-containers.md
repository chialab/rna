---
"@chialab/vite-plugin-csf": minor
"@chialab/vitepress-plugin-csf": minor
---

The MDX docs support the custom containers of VitePress: `::: info`, `::: tip`, `::: warning`, `::: danger` and `::: details`, each with an optional title after the type, closed by a `:::` line. The content can follow the opening line directly or come after a blank line. `remarkDocs` turns each container into a new `Container` block, with `type` and `title` props, and also converts the code groups and the alerts inside it. In the markdown of `@chialab/vite-plugin-csf`, such as the READMEs, a container is written as a GitHub-flavored alert, with its title in bold: `info` becomes `NOTE`, `tip` becomes `TIP`, `warning` becomes `WARNING` and `danger` becomes `CAUTION`. A `details` container is written as a `<details>` element. On the VitePress site the container is kept as it is, so VitePress renders it. `Container` is also exported from `@chialab/vitepress-plugin-csf/blocks`.
