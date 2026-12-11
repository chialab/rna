---
"@chialab/vite-plugin-csf": minor
"@chialab/vitepress-plugin-csf": patch
---

The API of an element has a States section, after its attributes: the states of DNA (`@state`), the properties reflected to an attribute with `:` (`:loading`) for CSS. Before, they were left out of the properties and of the attributes and shown nowhere. A state is listed by the name of its property, with its attribute when it is a different one: in markdown `- **loading** \`boolean\` (attribute: \`:loading\`, default: \`false\`) — The loading state.`, and in the table of the API of the VitePress theme next to its name. `buildReferenceIndex` has the new `states` section; the markdown of the API of an element is `referenceMarkdown` of the new `lib/markdown/reference.js` module, which the `ArgTypes` block uses.
