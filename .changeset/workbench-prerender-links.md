---
"@chialab/workbench": minor
---

The prerendered docs pages, for the clients without JavaScript, now list the links to the docs pages as the sidebar does
(by section, in the configured `order`, without the pages of a hidden tag), with the current one marked. The home page gets the same links. Before, a crawler that does not run
JavaScript could not reach the other pages from the one it entered, nor any page from the home page.
