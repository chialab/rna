---
"@chialab/vitepress-plugin-csf": patch
---

The API tables (`<ArgTypes>`) render the inline markdown of the descriptions (code, strong, emphasis, links) with `markdown-it`, the parser of VitePress, loaded with the API. Before, once the API was loaded, the backticks and the asterisks were shown as text. The HTML in the descriptions is still text.
