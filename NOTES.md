# Notes

## Design tokens (`vitepress-plugin-dtcg`)

- One package, a VitePress plugin with its theme and blocks. A separate `vite-plugin-dtcg` is worth extracting only when something else needs the parsing.
- The CSF packages do not export `DesignToken` and `TokenGrid`, and do not depend on the DTCG package.
- Icon galleries, do/don't, status badges and Figma embeds are not DTCG: they stay out of the package.
- `vitepress-plugin-csf` renders the markdown of the MDX pages with the Vite config **file** of the stories, not with the plugins of the site: `dtcg()` must be in that file.
- The two environments have different Vite roots, so relative `tokens` paths start from the working directory.
- Terrazzo's `transformCSSValue` writes aliases as references unless `aliasOf`, `aliasChain` and `partialAliasOf` are removed from the token.
- Tokens in `@chialab/cells`: not started. `calc()` scales have no DTCG equivalent, and gradients lose their direction.
- Card previews are in `lib/theme/previews.js`. What only the browser knows (custom properties, pixels, contrast) is read after mount, so it is not in the built HTML.
- A new card `type` needs a preview there, a style, and a row in the docs table.
- Terrazzo sorts tokens by name: they are sorted back by their position in the files. Its sRGB `rgb()` values are rewritten in hex when exact.
