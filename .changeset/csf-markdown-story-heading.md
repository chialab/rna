---
"@chialab/vite-plugin-csf": minor
"@chialab/workbench": patch
---

The markdown of a docs page writes the name of a story as a `####` heading before its source, like the tabs of a code group, instead of a `[name]` label after the language of the code block (` ```tsx [Primary] `), which only VitePress reads and which the other renderers of markdown show as text of the info string.
