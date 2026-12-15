---
"@chialab/vite-plugin-csf": patch
"@chialab/vitepress-plugin-csf": patch
---

The API of an element (`ArgTypes` and its markdown) now shows the attribute of a property next to its name when it differs from it, in square brackets like a CSS attribute selector (`maxLength [max-length]`; `open` stays `open`), instead of listing it again in the attributes section. The attributes section of `buildReferenceIndex` keeps only the attributes that no property is linked to, and it is left out when there are none. The attribute of a state is also written in square brackets (`loading [:loading]`) instead of parentheses, and the markdown names it after the name of the item instead of among its details (`attribute: …`).
