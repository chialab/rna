---
"@chialab/vite-plugin-csf": patch
"@chialab/vitepress-plugin-csf": patch
---

The API of an element has a States section, right after its properties: the properties reflected to an attribute that starts with `:` (`:loading`), as a state of DNA (`@state`) can be. Before, they were left out of the properties and of the attributes and shown nowhere. A state is listed by the name of its property, with its attribute when it is a different one: in markdown `- **loading** \`boolean\` (attribute: \`:loading\`, default: \`false\`) — The loading state.`, and in the table of the API of the VitePress theme next to its name. `buildReferenceIndex` (`@chialab/vite-plugin-csf/reference`) has the new `states` section.
