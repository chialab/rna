---
"@chialab/cem-analyzer": patch
---

The analyzer resolves the relative imports of the files whose path starts with a drive letter, like `C:/project/index.ts`. Before, the drive was read as the host of a URL: `export * from './alpha.ts'` did not find the file, and the exports of a module on Windows missed the ones it re-exported.
