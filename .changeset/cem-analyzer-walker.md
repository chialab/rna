---
"@chialab/cem-analyzer": patch
---

`walk` visits the nodes in a loop, without a callback for every child and every node: the analysis is faster. The walk is the same: the nodes in the same order, the same branches skipped, a value that is not `null` or `undefined` stops it and is returned, and a callback that returns a promise is awaited before the rest of the walk.
