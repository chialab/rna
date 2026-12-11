---
"@chialab/vite-plugin-cem": minor
---

With `sources`, `virtual:custom-elements` exports `loaded(tag)`: the manifest of an element already loaded, at once, without awaiting `load`. `load` keeps the manifests it loads for `loaded`. In the server environments (for example the markdown of the docs), a module that defines elements of the sources, or imports a module of the sources, also imports the manifests of the elements of those modules, so `loaded` gives the manifest of every element whose module the page imported. The importers load them too, because a build may leave out a module of elements imported only for the definitions of its elements. The browser is unchanged: it loads a manifest only when it asks for it.
