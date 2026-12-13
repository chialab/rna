---
"@chialab/cem-analyzer": patch
---

The declarations that a module does not export are removed with one lookup of the names of its exports, instead of a search of all its exports for every declaration: a module with thousands of exports is analyzed in linear time. The same declarations are kept.
