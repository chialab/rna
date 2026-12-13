---
"@chialab/cem-analyzer": patch
---

Print the types, defaults and options of the analysis with one set of esrap visitors, built once, instead of building a new one for every node: the analysis is faster and its output does not change.
