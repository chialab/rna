---
"@chialab/vitest-csf-visual-regression": major
---

Support Storybook 11 and CSF Factories (CSF 4).

- Stories created with `meta.story()` get a visual regression test too, and tests attached with `story.test()` are skipped. Stories, meta and preview are recognized with Storybook's `isStory`, `isMeta` and `isPreview`.
- CSF 3 stories are composed with their meta with the framework's `composeStory` and run like CSF Factories stories, instead of being rendered with `renderStory` without their meta: meta args, decorators and render now apply, and stories without their own `render` are tested too. The framework only needs to export `composeStory` and `setProjectAnnotations`.
- `storybook` `^11.0.0` is now a peer dependency.
