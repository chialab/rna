---
"@chialab/vitepress-plugin-csf": minor
---

The pages of the entries have paths instead of the hash of the address. The pages of a component are in a folder of their own, inside a folder for every section of its title, named as the ids name the titles. For `Forms/Button`:
- its docs page is `<route>forms/button/` (an `index.md`);
- every story has a page of its own, `<route>forms/button/<name>` (`/components/forms/button/primary`), titled with its component and its name. The name is the one of the id of the story.

The args of the controls stay in the query of the address. Before, the stories were shown in one page, `/components/story#<id>`, and the docs pages were `/components/<id>`: update the links that point to them.

The sidebar of a folder opens its component, for its docs page and for its stories. The links of the sidebar, of the footer of the docs pages, of `<LinkTo>` and of the stories of the docs pages go to the new pages. New exports:
- `entryLink(route, entry)` gives the link of an entry;
- `entryLinks(options)` gives the links of all the entries by their id, to rewrite the links of a site.

`searchRender` indexes every story as its page. `vitepress-plugin-llms` writes the markdown of the docs page of a component as `<route>forms/button.md`, and the dev server serves it there. Leave the pages of the stories out of it with `ignoreFiles: storyFiles(options)`, the files of the pages of the stories. `<StoryPage>` without `of` shows the story of the page of the dynamic route (its `entry` parameter).
