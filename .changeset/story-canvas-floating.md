---
"@chialab/vitepress-plugin-csf": patch
---

Let the floating panels of a story exit its canvas in the docs pages. Before, the canvas clipped its content, so a panel opened near the bottom of a story (for example the options of an autocomplete) was cut off or had no room to open. Now the canvas does not clip its content, and it is positioned only while it shows the loader.
