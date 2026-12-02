---
"@chialab/storybook-dna": major
"@chialab/storybook-dna-vite": major
---

Update to Storybook 11. The peer dependency on `storybook` is now `^11.0.0` (and `@storybook/builder-vite` `^11.0.0` for the Vite framework): Storybook 10 is no longer supported.

`@chialab/storybook-dna-vite` now resolves the builder and the renderer presets with `import.meta.resolve`, as the official frameworks do. Storybook 11 resolves the presets relative to its own package, so with the previous bare specifiers the builder could not be found in strict `node_modules` layouts such as pnpm's.

The entrypoints follow the official web components renderer:

- The preview annotations are split in `entry-preview`, `entry-preview-argtypes` (always loaded) and `entry-preview-docs` (only with the docs addon), exported as `@chialab/storybook-dna/entry-preview*` instead of `@chialab/storybook-dna/lib/entry-preview*.js`.
- The source decorator only runs when the snippets are generated in the preview (`features.docgenServer: false`).
- The `prepareForInline` docs parameter, which Storybook 11 no longer reads, has been removed, together with the `react` dependency it needed.
- `@chialab/storybook-dna-vite` contains only browser code: `definePreview` is exported from it, and the Node.js helpers are in the new `@chialab/storybook-dna-vite/node` entrypoint (`defineMain`). `@chialab/storybook-dna` exports `__definePreview`, as the official renderers.
- The framework names are typed with `CompatibleString`, and the `customElementsManifest` option is the `DnaFrameworkOptions` type of the renderer.
