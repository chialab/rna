---
"@chialab/cem-analyzer": patch
---

Fix the inheritance of the elements that extend a class of another package.

- A member that overrides one of the superclass keeps its own data: its type is no longer replaced by the one of the superclass (for example a getter that narrows the type), and it is no longer marked as inherited. The superclass only adds what the override does not declare, such as its description.
- `inheritedFrom` refers to the class that declares the item, and no longer to the closest superclass when that one inherits it too. In `bundle`, an item inherited from another package refers to it with `package`, whether that package was bundled before or after the element.
- The icons of a superclass are inherited in `bundle` even when its package is bundled after the element: the list of the inherited keys had `icones` in place of `icons`.

The manifest of a `bundle` no longer depends on the order of the packages.
