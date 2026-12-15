---
"@chialab/vitepress-plugin-csf": minor
---

Show a loading state on the canvas of the stories. Before, the frame of the story page and the canvas of a story in a docs page were blank until the story was rendered. Now a light of the brand color runs around the edge of the frame until the story reports that it is rendered, and the canvas is marked with `aria-busy` meanwhile. With reduced motion the ring pulses instead of running, and in forced colors it uses the `Highlight` color. The iframe of the story page is now inside a `vp-csf-frame` element that takes its size: the `iframe.vp-csf-frame` selector becomes `.vp-csf-frame > iframe`.
