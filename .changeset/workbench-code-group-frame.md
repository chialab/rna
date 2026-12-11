---
"@chialab/workbench": patch
---

The code groups of the docs pages have one frame again: the code of a tab no longer has its own border, radius and margin inside the group. The styles of the docs pages are now in a layer of their own (`workbench`), after the layers of the project, so a theme of the project that declares layers with the same names (`theme`, `base`, `utilities`) in another order no longer lets the prose of the page override the utilities of the workbench.
