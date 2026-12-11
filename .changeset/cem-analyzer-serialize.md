---
"@chialab/cem-analyzer": minor
---

The DNA plugins store the `toAttribute` function of a property in the `serialize` field of its attribute, as the source of a plain JavaScript function expression that can be restored with `new Function(`return ${serialize}`)()`. Only inline functions that are self-contained are serialized: types are stripped, and functions using `this`, imports, module-level bindings or non-standard globals are skipped. Properties declared with `@property` on getters and setters now produce an attribute too, as the ones declared on fields already did.
