---
"@chialab/vite-plugin-csf": patch
---

A page can show the stories of more modules: `<Canvas>` has the id and the name of the stories of every stories module the page imports (`import * as Stories from './button.stories'`) among the `stories` of the config, not only of the one given to `<Meta of>`. In a VitePress site the others were "Unknown story: undefined".
