---
"@chialab/workbench": minor
---

The workbench shows the unit tests of a story in the shell (`tests` option: `true`, or the Vitest config, projects and browser of the runs). The stories list their test files in a `vitest` field, of the meta (the tests of every story of the module and of its docs page) or of a story (after the ones of the meta): a path or a glob, or an array of them, relative to the stories module (or to the Vite root, with a leading `/`), read without running the module. The types of the field are in `@chialab/workbench/csf`. In dev, the shell lists the test files of the story and runs them on the dev server, which creates Vitest on the first run and sends the results over the websocket of Vite as they come; a run can be cancelled. The panel reports the paths that match no file and the files that the Vitest config does not include. `vitest` is an optional peer dependency. `tinyglobby` is now a dependency, since the dev server uses it.
