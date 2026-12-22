---
"@chialab/vitepress-plugin-csf": patch
---

The line height of the text in the frame of a story is relative to its font size (`1.5`) instead of fixed (`24px`). The text with the default size of 16px looks the same, but the elements with another font size no longer inherit 24px: the lines of a large title that wraps do not overlap. Its font size is `1rem` instead of `16px`, so it follows the font size set in the browser or on the root element by the theme of the project.
