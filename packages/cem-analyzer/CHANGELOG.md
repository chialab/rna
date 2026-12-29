# @chialab/cem-analyzer

## 0.2.4

### Patch Changes

- fa89c78: Keep the declared type of a field initialized with a literal, an array or an object: `error: Error | null = null` was documented as `null`. The manifests and the READMEs made from them can change.

## 0.2.3

### Patch Changes

- 8d23fca: A class can hide a member that it inherits: it declares it again with `@internal` or `@ignore`, for example `/** @internal */ declare autoFocus: boolean;`. The `superclass` of the class has a new `overrides` key in the manifest, with what changes for the inherited members by their name (`{ "autoFocus": { "privacy": "private" } }`), also in the classes that extend it. The inherited members stay as they are in the superclass: who shows them merges the overrides, with `mergeOverrides(declaration)` of `@chialab/cem-analyzer/helpers`. The docs and the controls of the stories do it, and leave out these members and their attributes.
  
  A member is declared again with `declare`, `override`, `@override` or `@inheritdoc`: the other internal members are not in the manifest, as before.
- 86c9d7b: Keep the dashes in the names of the slots documented with `@slot`: `@slot drop-indicator` was written as `dropindicator`. A lone dash (`@slot - Description`) is still the default slot.

## 0.2.2

### Patch Changes

- 7570c33: The JSDoc of a node is found without searching the nodes of its file and without sorting its comments every time: the analysis of large files is faster, and it reads the same comments.
- 7570c33: The phases of the plugins are called in a loop, without a callback for every plugin and every node: the analysis is faster. The plugins are called in the same order, and a phase that returns a promise is still awaited before the next plugin.
- 7570c33: Print the types, defaults and options of the analysis with one set of esrap visitors, built once, instead of building a new one for every node: the analysis is faster and its output does not change.
- 7570c33: The declarations that a module does not export are removed with one lookup of the names of its exports, instead of a search of all its exports for every declaration: a module with thousands of exports is analyzed in linear time. The same declarations are kept.
- 7570c33: `walk` visits the nodes in a loop, without a callback for every child and every node: the analysis is faster. The walk is the same: the nodes in the same order, the same branches skipped, a value that is not `null` or `undefined` stops it and is returned, and a callback that returns a promise is awaited before the rest of the walk.

## 0.2.1

### Patch Changes

- 841519c: The analyzer resolves the relative imports of the files whose path starts with a drive letter, like `C:/project/index.ts`. Before, the drive was read as the host of a URL: `export * from './alpha.ts'` did not find the file, and the exports of a module on Windows missed the ones it re-exported.

## 0.2.0

### Minor Changes

- f931d4b: The DNA plugins use the `defaultValue` option of a property as the `default` of its field and of its attribute when the property has no initializer, as for a property declared on a getter and a setter. Before, such a property had no default in the manifest. The initializer, when there is one, is still the default: it is the value of a new element.
- d5f29ff: The DNA plugins store the `toAttribute` function of a property in the `serialize` field of its attribute, as the source of a plain JavaScript function expression that can be restored with `new Function(`return ${serialize}`)()`. Only inline functions that are self-contained are serialized: types are stripped, and functions using `this`, imports, module-level bindings or non-standard globals are skipped. Properties declared with `@property` on getters and setters now produce an attribute too, as the ones declared on fields already did.

## 0.1.9

### Patch Changes

- ffe745b: Fix the inheritance of the elements that extend a class of another package.
  
  - A member that overrides one of the superclass keeps its own data: its type is no longer replaced by the one of the superclass (for example a getter that narrows the type), and it is no longer marked as inherited. The superclass only adds what the override does not declare, such as its description.
  - `inheritedFrom` refers to the class that declares the item, and no longer to the closest superclass when that one inherits it too. In `bundle`, an item inherited from another package refers to it with `package`, whether that package was bundled before or after the element.
  - The icons of a superclass are inherited in `bundle` even when its package is bundled after the element: the list of the inherited keys had `icones` in place of `icons`.
  
  The manifest of a `bundle` no longer depends on the order of the packages.
- 5289fd0: Fix the entrypoint of a package in `bundle`. `generate` sorts the modules by path and the first one was used as the entrypoint, so a file that sorts before the real entrypoint (for example `axes.ts` before `index.ts`) replaced it and the package exported only what that file exports. The classes were no longer reachable by name from the other packages, and the inherited members of the elements that extend them were missing from the manifest. The entrypoint is now the module of the first source file passed for the package, which is the first one the resolver reaches.

## 0.1.8

### Patch Changes

- 68bf122: Add `static` and `deprecated` values to methods.

## 0.1.7

### Patch Changes

- dfa5f2c: Update types constraint.

## 0.1.6

### Patch Changes

- 5f39e93: Sort symbols.

## 0.1.5

### Patch Changes

- c200a85: Use version range for oxc-parser.
- c405c10: Update `oxc-parser` to `^0.114.0` and migrate AST consumers to the ESTree-conformant node shape.

## 0.1.4

### Patch Changes

- 454faf7: Improve DNA properties detection.

## 0.1.3

### Patch Changes

- eb5609c: Fix DNA plugins order.

## 0.1.2

### Patch Changes

- 46f9803: Add support for documenting `AssignmentPattern` parameters.
- 048082c: Add `helpers` export.

## 0.1.1

### Patch Changes

- d3037b1: Add `exports` field to package.json

## 0.1.0

### Minor Changes

- e7667f7: First release.
