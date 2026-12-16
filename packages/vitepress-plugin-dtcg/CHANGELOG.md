# @chialab/vitepress-plugin-dtcg

## 0.1.3

### Patch Changes

- b8b55d7: In the row of a text color on a swatch card, the contrast icon and the button that copies the value are centered on the line of the name. They used to sit at the top of the line. The copy button is now an 18px square, as tall as the line of the name, with its icon centered. Before, it was 20 by 15 pixels and its icon was pushed down.

## 0.1.2

### Patch Changes

- ca6cfb5: Change the swatch card of a `background` design token with `color` tokens nested in it. Before, the contrast of each text color was written in full in a footer at the bottom of the card, and the nested text cards were painted on the swatch. Now the swatch shows a sample ("Ag") of every text color, and each text color is a row under the name of the swatch: its name, an icon of success or failure of the contrast on the same line, and the button to copy the value. The icon says whether the pair reaches AA for normal text, and the ratio with the WCAG level (`12.6:1, AAA`) is not written: it is shown on hover and focus, until `Escape` dismisses it. A grid with swatches has cards at least 12rem wide, so that the names of the colors fit. On a swatch the value is not written: a second button with an icon, next to the name, copies it (`Copy value`, with the value as its title); the name is copied by a click on it, which underlines it on hover. The footer (`vp-dtcg-footer`) and the `swatchContrastsOf` helper are gone.

## 0.1.1

### Patch Changes

- 82f89bc: The color cards and the previews of colors, gradients and shadows of the design tokens now use the border color of VitePress instead of the divider color. In the dark scheme the divider is so dark that a swatch with the same color as the page, like the text or the surface color, looked like an empty card: now it has a visible outline.

## 0.1.0

### Minor Changes

- 25db1d5: New package: document design tokens in a VitePress site, from CSS custom properties or from DTCG token and resolver files, with `DesignToken`, `TokenGrid`, `TokenTable`, `ColorMatrix` and `Token`.
