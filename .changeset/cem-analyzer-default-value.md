---
"@chialab/cem-analyzer": minor
---

The DNA plugins use the `defaultValue` option of a property as the `default` of its field and of its attribute when the property has no initializer, as for a property declared on a getter and a setter. Before, such a property had no default in the manifest. The initializer, when there is one, is still the default: it is the value of a new element.
