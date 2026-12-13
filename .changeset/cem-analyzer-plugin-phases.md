---
"@chialab/cem-analyzer": patch
---

The phases of the plugins are called in a loop, without a callback for every plugin and every node: the analysis is faster. The plugins are called in the same order, and a phase that returns a promise is still awaited before the next plugin.
