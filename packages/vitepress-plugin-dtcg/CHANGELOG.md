# @chialab/vitepress-plugin-dtcg

## 0.1.1

### Patch Changes

- 82f89bc: The color cards and the previews of colors, gradients and shadows of the design tokens now use the border color of VitePress instead of the divider color. In the dark scheme the divider is so dark that a swatch with the same color as the page, like the text or the surface color, looked like an empty card: now it has a visible outline.

## 0.1.0

### Minor Changes

- 25db1d5: New package: document design tokens in a VitePress site, from CSS custom properties or from DTCG token and resolver files, with `DesignToken`, `TokenGrid`, `TokenTable`, `ColorMatrix` and `Token`.
