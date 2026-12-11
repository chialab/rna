---
"@chialab/vite-plugin-csf": patch
"@chialab/vitepress-plugin-csf": patch
---

The markdown of a `<details>` element in an MDX page keeps only its tags and its `<summary>` as HTML: its content is now written as markdown between blank lines, as GitHub reads it, instead of raw HTML. Headings, lists and code blocks inside a disclosure are rendered like the rest of the page, with their syntax highlighting in VitePress. In the VitePress site, a disclosure of a docs page is framed, with the focus ring of VitePress on its summary. Its headings stay out of the outline of the page ("On this page"), as they are hidden while the disclosure is closed.
