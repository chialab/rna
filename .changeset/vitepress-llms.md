---
"@chialab/vitepress-plugin-csf": minor
---

The markdown for the machines is left to `vitepress-plugin-llms`. Before, the plugin built the plain markdown of every docs page (`docs/<id>.md`) with a render of its own, and the theme showed a "Copy as Markdown" button. Now the docs pages give their content for the machines to `vitepress-plugin-llms` (the name and the source of every story in `<llm-only>`, which the site leaves out), which writes `llms.txt`, `llms-full.txt` and the markdown of every page, and gives the pages its "Copy page" button: add it after the plugins of the stories. Without it, the pages leave that content out. The `docs/<id>.md` files and the "Copy as Markdown" button are gone, and a build renders the docs pages once instead of twice. The search of a build indexes the pages of the site with the sources of the stories.
