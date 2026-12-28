# @chialab/vitest-plugin-guidepup

## 0.1.2

### Patch Changes

- 86c9d7b: `recording` and `reading` start the virtual screen reader on the body: the recordings also have the messages of the live regions that a library adds outside the container of the page. Update the snapshots that miss them. The page is the first child of the body, in a `<div>` instead of a `<main>`.

## 0.1.1

### Patch Changes

- fdcf644: The client exports `recording` and `reading`, which define a test each. `recording(title, render, steps)` records what
  the screen reader says while a user presses the keys of the steps, `reading(title, render)` records the page item by
  item. `render` fills the container that it receives, with any library. Before, every test had to render the page, start
  and stop the screen reader and match the snapshot by itself; `screenReader` still does it for the other cases.

## 0.1.0

### Minor Changes

- bb84269: New package: a Vitest plugin to record what a screen reader says in browser tests and compare it with a snapshot. The
  same test runs on the Guidepup virtual screen reader, in the page, and on NVDA, VoiceOver and Orca, driven by Guidepup
  through browser commands. The client (`@chialab/vitest-plugin-guidepup/client`) exports `screenReader`, with the
  commands of a user (`next`, `previous`, `act`, `press`, `type`), `step` to record what is said during some commands,
  and the `toMatchSpeechSnapshot()` matcher.
