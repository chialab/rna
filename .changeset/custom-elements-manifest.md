---
"@chialab/storybook-dna": major
"@chialab/storybook-dna-vite": major
---

Generate the docs of the components with Storybook's docgen server, like the official Storybook 11 web components framework. The runtime Custom Elements Manifest, deprecated by Storybook 11 and removed in Storybook 12, is gone.

- The renderer preset registers a docgen provider (`experimental_docgenProvider`, enabled by default with `isDocgenProviderEnabled`), run by Storybook in its docgen worker. It reads the description and the argTypes of the `meta.component` tag from the Custom Elements Manifest files and, for the tags that no file declares, from the sources reachable from the story file and the preview file, analyzed with `@chialab/cem-analyzer`. Packages imported with a bare specifier contribute their `customElements` manifest. Files are read again when they change.
- The manifest files are configured with the `customElementsManifest` framework option (paths relative to the Storybook config directory) or, when it is omitted, with the `customElements` field of the closest `package.json`. Globs are not supported, as in the official framework.
- The renderer preset registers a story docs provider (`experimental_storyDocsProvider`) that generates the source snippets statically from the story files, with templates and a `printHole` printer so that the snippets follow the controls (`experimentalLiveServerSnippets`).
- The Vite plugins that analyzed the modules and registered the manifest in the preview (`customElementsManifestPlugin`, the virtual module and the transform of the preview file) have been removed, together with `setCustomElementsManifest()`, `getCustomElementsManifest()`, `getCustomElementDeclaration()` and the `@chialab/cem-analyzer/helpers` re-exports.
- `meta.component` must be the tag name of the element, as a string.
