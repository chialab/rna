---
"@chialab/vitepress-plugin-csf": patch
---

The loader of a story runs around the edge of its box at the same speed along the whole edge. It was a conic gradient that turned around the center: on a wide box the light sped up along the long sides and slowed down at the corners, as if it had an easing. It is now a dash on the stroke of a rectangle whose length is normalized to 100, moved with a linear animation, and its trail fades smoothly. On the page of a story whose frame fills the stage, the light is drawn just inside the edge of the frame, so that the stage no longer clips it. With reduced motion the whole edge pulses, and in forced colors it uses `Highlight`.
