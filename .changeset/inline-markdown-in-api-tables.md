---
"@chialab/vitepress-plugin-csf": patch
---

The API tables (`<ArgTypes>`) render the inline markdown of the descriptions: code, strong, emphasis and links. Before, once the API was loaded, the backticks and the asterisks were shown as text. Everything else, HTML included, is still text.
