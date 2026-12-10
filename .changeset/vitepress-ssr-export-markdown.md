---
"@chialab/vitepress-plugin-csf": minor
---

The HTML of the docs pages now has the source of the stories and the API of the elements, from the markdown of the
pages, for the clients without JavaScript and the crawlers. Before, the API was loaded only in the browser and the
source was not shown. Every story of a docs page now shows its source under it, folded ("Code"); `<ArgTypes>` shows the
API in markdown until it loads its own, with its headings as bold text so that they stay out of the outline.
