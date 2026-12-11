---
"@chialab/vitepress-plugin-csf": patch
---

The header of the story page has two buttons of VitePress (`VPButton`), with an icon only and their labels in `aria-label`:

- "Open in a new tab", which links to the preview of the story and was in the "Preview" section of the panel;
- the "Tools" toggle after it, `alt` while the tools are hidden and `brand` while they are shown.

Before, the toggle was a button with a text label and styles of its own that imitated `VPButton`.
