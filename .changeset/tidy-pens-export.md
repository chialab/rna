---
"@chialab/cem-analyzer": patch
---

Fix the entrypoint of a package in `bundle`. `generate` sorts the modules by path and the first one was used as the entrypoint, so a file that sorts before the real entrypoint (for example `axes.ts` before `index.ts`) replaced it and the package exported only what that file exports. The classes were no longer reachable by name from the other packages, and the inherited members of the elements that extend them were missing from the manifest. The entrypoint is now the module of the first source file passed for the package, which is the first one the resolver reaches.
