---
"@chialab/cem-analyzer": patch
"@chialab/vite-plugin-csf": patch
"@chialab/storybook-dna": patch
---

A class can hide a member that it inherits: it declares it again with `@internal` or `@ignore`, for example `/** @internal */ declare autoFocus: boolean;`. The `superclass` of the class has a new `overrides` key in the manifest, with what changes for the inherited members by their name (`{ "autoFocus": { "privacy": "private" } }`), also in the classes that extend it. The inherited members stay as they are in the superclass: who shows them merges the overrides, with `mergeOverrides(declaration)` of `@chialab/cem-analyzer/helpers`. The docs and the controls of the stories do it, and leave out these members and their attributes.

A member is declared again with `declare`, `override`, `@override` or `@inheritdoc`: the other internal members are not in the manifest, as before.
