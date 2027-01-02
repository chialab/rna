---
"@chialab/vitest-plugin-guidepup": minor
---

NVDA records the whole announcement of a command. Before, it recorded only the first phrase: a dialog that opened was "expanded", without its title, and a live region was often missing. The recordings made with NVDA must be updated, and each command takes about half a second more.

NVDA leaves the focus mode when it enters the page. Before, on Firefox, a whole session could start in it, and every `reading` failed.

VoiceOver with `voiceOverSpeech` records only once a phrase that is repeated by the same command, and waits longer for the first one.
