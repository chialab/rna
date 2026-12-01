---
"@chialab/storybook-dna": minor
---

Add support for CSF Factories (CSF 4). The new `definePreview` export (also available as `__definePreview`) creates a preview with the DNA rendering annotations; `preview.meta()` and `meta.story()` infer the story args from the properties of the custom element registered in `HTMLElementTagNameMap`. The new `DnaPreview`, `DnaMeta` and `DnaStory` types describe the objects returned by the factories. CSF 3 stories (`Meta` and `StoryObj`) keep working, and the two formats can be mixed in the same project.

Import `definePreview` from `@chialab/storybook-dna` in `.storybook/preview.ts`: the entrypoint of `@chialab/storybook-dna-vite` also contains Node.js code and must not be bundled for the browser.
