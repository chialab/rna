---
"@chialab/vitepress-plugin-csf": patch
---

The styles of the frame of the stories read the information of a module of the bundle once: before, a module imported by many others was looked up again for each of them. The build is faster and the styles do not change.
