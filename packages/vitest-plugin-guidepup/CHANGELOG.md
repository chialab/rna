# @chialab/vitest-plugin-guidepup

## 0.1.0

### Minor Changes

- bb84269: New package: a Vitest plugin to record what a screen reader says in browser tests and compare it with a snapshot. The
  same test runs on the Guidepup virtual screen reader, in the page, and on NVDA, VoiceOver and Orca, driven by Guidepup
  through browser commands. The client (`@chialab/vitest-plugin-guidepup/client`) exports `screenReader`, with the
  commands of a user (`next`, `previous`, `act`, `press`, `type`), `step` to record what is said during some commands,
  and the `toMatchSpeechSnapshot()` matcher.
