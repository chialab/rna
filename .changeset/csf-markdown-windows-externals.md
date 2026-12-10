---
"@chialab/vite-plugin-csf-markdown": patch
---

The build of the markdown imports the external modules of the pages by their file URL: on Windows, Node does not import an absolute path (`C:/…`), and every page failed.
