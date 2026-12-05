# @chialab/cem-analyzer

## 0.1.9

### Patch Changes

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
