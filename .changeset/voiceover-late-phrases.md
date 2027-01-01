---
"@chialab/vitest-plugin-guidepup": patch
---

With VoiceOver, the recordings also have what is said some time after a command, such as the new state of a button. Before, the last phrase was read only once, right after the command: what came later was missing, or was recorded in the next step. The commands take longer, so the tests may need a longer `testTimeout`, and the recordings made with VoiceOver must be updated. The hints of VoiceOver ("You are currently on…") are off.

With Orca, the plugin works again with the current version of Guidepup, whose commands were renamed. Its recordings have the whole announcement, instead of the name of the key that was pressed, and `next` and `previous` go through all the content of the page: before, they skipped what is inside of an element, and could miss the end of a `reading`.

With a real screen reader, a `reading` never has the "Before" button, which was there only in some runs.

A `reading` that does not get to the end fails after ten items that say nothing new, also when it goes around the same ones, instead of a hundred, with the last phrases in the message.
