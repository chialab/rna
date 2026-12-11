---
"@chialab/vite-plugin-csf": patch
---

The build of the markdown failed when a page imported a package with a native addon (a `.node` file, such as the canvas
of `skia-canvas`), which cannot be bundled. Native addons are now left out of the bundle and required by their absolute
path.
