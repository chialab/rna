---
"@chialab/vitest-plugin-guidepup": minor
---

The new `voiceOverSpeech` option takes the path of Guidepup Speech, a silent voice that sends what VoiceOver says. With it the plugin does not have to ask VoiceOver for its last phrase again and again: the tests are about three times faster, and the recordings have all the phrases.

When a real screen reader fails, the test has the message of the error with the ones of its causes. Before, some errors made Node run out of memory.
