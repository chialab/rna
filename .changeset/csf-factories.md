---
"@chialab/storybook-dna": minor
"@chialab/storybook-dna-vite": minor
---

Add support for CSF Factories (CSF 4). `definePreview`, exported by `@chialab/storybook-dna-vite` (`__definePreview` in `@chialab/storybook-dna`), creates a preview with the DNA rendering and docs annotations; `preview.meta()` and `meta.story()` infer the story args from the properties of the custom element registered in `HTMLElementTagNameMap`. The new `DnaPreview`, `DnaMeta`, `DnaStory` and `DnaTypes` types describe the objects returned by the factories. CSF 3 stories (`Meta` and `StoryObj`) keep working, and the two formats can be mixed in the same project.
