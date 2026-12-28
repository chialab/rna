---
"@chialab/cem-analyzer": patch
"@chialab/vite-plugin-cem": patch
---

A member of a superclass that a subclass declares again with `@internal` or `@ignore` is not inherited anymore, neither the member nor its attribute, by the subclass and by the classes that extend it: `/** @internal */ declare autoFocus: boolean;`. The superclass keeps it.
