---
"@chialab/vitest-plugin-guidepup": patch
---

`recording` and `reading` start the virtual screen reader on the body: the recordings also have the messages of the live regions that a library adds outside the container of the page. Update the snapshots that miss them. The page is the first child of the body, in a `<div>` instead of a `<main>`.
