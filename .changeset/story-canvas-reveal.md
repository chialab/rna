---
"@chialab/vitepress-plugin-csf": patch
---

The stories of the docs pages grow to their height when they are rendered, instead of jumping to it. While a story loads, its canvas keeps the height of the loader and clips the story. It then grows to the height of the story with a transition, in the browsers that can interpolate `height: auto`, and only after the transition do the floating panels of the story exit the canvas again. Browsers without that support, and users who prefer reduced motion, get the height at once. A framed story now posts its height before it reports that it has rendered, so the canvas grows straight to the final height.
