---
"@chialab/storybook-dna": major
"@chialab/storybook-dna-vite": major
---

Provide the Custom Elements Manifest with Storybook's configuration instead of the runtime API, like the official Storybook 11 web components framework.

Breaking changes:

- `setCustomElementsManifest()` is no longer exported by `@chialab/storybook-dna`. `getCustomElementsManifest()` is still available to read the manifest. The `setCustomElements()` API, which belonged to the official framework, was never provided, and its leftovers (error message, `__STORYBOOK_CUSTOM_ELEMENTS__` declaration) have been removed.
- The `customElementsManifest` option of `@chialab/storybook-dna-vite` replaces the runtime call. It accepts a path, a glob or a list of them, relative to the Storybook config directory:

  ```ts
  // .storybook/main.ts
  export default {
      framework: {
          name: '@chialab/storybook-dna-vite',
          options: { customElementsManifest: ['../packages/*/dist/custom-elements.json'] },
      },
  };
  ```

  When the option is omitted, the `customElements` field of the closest `package.json` is used. The manifests are loaded when Storybook starts and restart the preview when they change in development.

Other changes:

- The elements declared by the manifest files take precedence: the sources of those elements are not analyzed anymore. The elements that no file declares are still analyzed from their sources (so the docs work in development without a built manifest) and registered by the modules that define them, through the new internal `@chialab/storybook-dna/custom-elements-manifest` entrypoint.
- Manifests are registered in the preview even with CSF Factories previews, where Storybook ignores the preview annotations of the presets.
- `@chialab/cem-analyzer` is now a dependency of `@chialab/storybook-dna`: it was imported at runtime but declared as a dev dependency.
