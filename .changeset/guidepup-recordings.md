---
"@chialab/vitest-plugin-guidepup": patch
---

The client exports `recording` and `reading`, which define a test each. `recording(title, render, steps)` records what
the screen reader says while a user presses the keys of the steps, `reading(title, render)` records the page item by
item. `render` fills the container that it receives, with any library. Before, every test had to render the page, start
and stop the screen reader and match the snapshot by itself; `screenReader` still does it for the other cases.
