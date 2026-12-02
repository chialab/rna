---
"@chialab/storybook-dna": patch
---

Fix the story returned by `composeStory()` and `composeStories()` when it is called as a function. It wrapped the result of the story with `h()`, which only worked for DOM nodes and made DNA throw (`e.indexOf is not a function`) for the usual virtual nodes and HTML strings. It now returns the template of the story, parsing HTML strings, so it can be passed to DNA's `render()`.
