---
"@chialab/vitepress-plugin-csf": patch
---

In the dev server, the markdown of a docs page (`/components/<section>/<component>.md`) is served when it is asked, rendered with its content for the machines and without the components of the theme (`machineMarkdown`): the "Copy page" button of `vitepress-plugin-llms`, whose markdown is written only by a build, copied the HTML of the page and its "View as Markdown" link answered 404.
