---
"@chialab/vite-plugin-cem": patch
---

The manifest of a build without `sources` is the same at every build. Before, the files of a module came in the order of the transforms of the build, which changes from a build to another, and the analyzer read the first one as the entrypoint of the module. A module with more files, or a library with more entries, got the exports of a random file, and declarations with the same name could swap their names (`library` and `library1`). Now the files of a module are analyzed like the `sources`: the ones that match `entrypoint` first, then the others in the order of their paths. The `entrypoint` option applies to the builds too.
