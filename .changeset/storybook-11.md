---
"@chialab/storybook-dna": major
"@chialab/storybook-dna-vite": major
---

Update to Storybook 11. The peer dependency on `storybook` is now `^11.0.0` (and `@storybook/builder-vite` `^11.0.0` for the Vite framework): Storybook 10 is no longer supported.

`@chialab/storybook-dna-vite` now resolves the builder and the renderer presets with `import.meta.resolve`, as the official frameworks do. Storybook 11 resolves the presets relative to its own package, so with the previous bare specifiers the builder could not be found in strict `node_modules` layouts such as pnpm's.

`@chialab/storybook-dna` now declares `react` (`^18.0.0 || ^19.0.0`) as a peer dependency: the inline docs preview already imported it, but it was not declared, so it could not be resolved with strict `node_modules` layouts.
