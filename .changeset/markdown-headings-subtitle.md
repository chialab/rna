---
"@chialab/vite-plugin-csf": minor
"@chialab/vitepress-plugin-csf": patch
"@chialab/workbench": patch
---

The markdown of an MDX page changes its headings only when the page has a subtitle, a level 2 heading right after the title, without even an empty element between them (like the docs of Storybook): there, as before, the level 2 headings are bold text and the rest go up a level. Before, every page lost its level 2 headings, so a page with its sections at level 2 (a guide, for example) had no headings and no outline in VitePress and in the static HTML of the workbench. Now those sections stay level 2 headings.
