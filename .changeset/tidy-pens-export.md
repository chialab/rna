---
"@chialab/cem-analyzer": patch
---

Fix the entrypoint of a package in `bundle`. The modules of a package are sorted by path and the first one was used as its entrypoint, so a helper file that sorts before the others (for example `axes.ts`) replaced the `index` file and the package exported only what that helper exports. The classes were no longer reachable by name from the other packages, and the inherited members of the elements that extend them were missing from the manifest. The entrypoint is now the `index` file closest to the root of the package, or the first module when there is none.
