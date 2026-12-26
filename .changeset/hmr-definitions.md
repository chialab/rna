---
"@chialab/hmr-dna": patch
---

Support the versions of DNA that keep the listeners and the observers of each class apart, instead of sharing them by tag name. With them, a hot update removed the listeners and the observers of the new definition, as if they were the ones of the previous definition.
