---
"@chialab/vitepress-plugin-csf": minor
---

The tools of the preview of a story can be configured: `config.tools` sets them by id (`viewport`, `vision` and the ids of the globals), all shown by default, and a tool set to `false` is not shown. A global without its tool has its default value: `{ theme: false }` leaves the theme of the stories to the appearance toggle of VitePress. The side panel of the page of the stories also collapses, with the "Tools" toggle of its header, and the story takes its space, also on small screens: the state is kept for every page.
