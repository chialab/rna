---
"@chialab/vitepress-plugin-csf": minor
---

The theme opens the links of Storybook on the page of their entry. These are links like `?path=/docs/<id>` for a docs page and `?path=/story/<id>` for a story. This covers the links of the docs written for Storybook, and the URLs of a site that was a Storybook before, on any of its pages. Before, a site had to rewrite those links itself, for example with a rule of markdown-it and `entryLinks`. A URL of Storybook that opens the site is replaced in the history by the URL of the page. The new `storybookEntry(href)` of the links gives the id of the entry of such a link.
