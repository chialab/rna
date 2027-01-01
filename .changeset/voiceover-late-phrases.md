---
"@chialab/vitest-plugin-guidepup": patch
---

With VoiceOver, the recordings also have what is said some time after a command, such as the new state of a button. Before, the last phrase was read only once, right after the command: what came later was missing, or was recorded in the next step. The commands take longer, so the tests may need a longer `testTimeout`, and the recordings made with VoiceOver must be updated.

With Orca, the plugin works again with the current version of Guidepup, whose commands were renamed.
