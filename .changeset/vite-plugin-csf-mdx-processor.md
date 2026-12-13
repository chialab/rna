---
"@chialab/vite-plugin-csf": patch
---

The markdown of the MDX pages is compiled with one MDX processor, set up once, instead of a new one for every page: the pages compile faster and their markdown does not change.
