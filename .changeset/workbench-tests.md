---
"@chialab/workbench": minor
---

The workbench shows the unit tests of a story in the shell (`tests` option: the globs of the test files and the Vitest config, projects and browser of the runs). In dev, the shell lists the test files of the package of the story (the closest `package.json`) and runs them on the dev server, which creates Vitest on the first run and sends the results over the websocket of Vite as they come; a run can be cancelled. `vitest` is an optional peer dependency. `tinyglobby` is now a dependency, since the dev server uses it.
