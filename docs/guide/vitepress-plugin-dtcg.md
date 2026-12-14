# VitePress plugin DTCG

Document design tokens in a [VitePress](https://vitepress.dev/) site. It shows the CSS custom properties of your stylesheets and the tokens of [DTCG 2025.10](https://www.designtokens.org/tr/2025.10/) files.

## Install

```bash
npm i -D @chialab/vitepress-plugin-dtcg
```

## Setup

Add the plugin to the Vite config and register the components in the theme.

```ts[vite.config.ts]
import dtcg from '@chialab/vitepress-plugin-dtcg';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [dtcg({ tokens: resolve(import.meta.dirname, 'tokens/app.resolver.json') })],
});
```

```ts[docs/.vitepress/theme/index.ts]
import { enhanceApp } from '@chialab/vitepress-plugin-dtcg/theme';
import DefaultTheme from 'vitepress/theme';

export default { extends: DefaultTheme, enhanceApp };
```

With [VitePress plugin CSF](/guide/vitepress-plugin-csf), extend its theme instead, and put `dtcg()` in the Vite config file of the stories, next to the plugin of `@chialab/vite-plugin-csf`: that file also renders the markdown of the MDX pages.

`tokens` is a resolver file or a list of token files, merged in their order. It is optional: without it, the components show only CSS custom properties. Relative paths start from the working directory.

## Components

In the markdown pages of the site, use the components directly. In MDX pages, import the blocks:

```mdx
import { ColorMatrix, DesignToken, Token, TokenGrid, TokenTable, TokenViewSwitch } from '@chialab/vitepress-plugin-dtcg/blocks';

<TokenGrid>
    <DesignToken name="--color-primary" type="background" />
    <DesignToken token="color.brand" />
</TokenGrid>

<TokenTable group="color" />
<TokenTable names={['--font-size-1', '--font-size-2']} type="size" />
<ColorMatrix text={['--color-text']} background={['--color-surface']} />

Links use <Token name="--color-primary" type="color" />.
```

| Component | Props |
| --- | --- |
| `<DesignToken>` | `name` (a custom property) or `token` (the id of a DTCG token), `type`, `value`. Cards can be nested. |
| `<Token>` | `name` or `token`, `type`. A token cited in a sentence: copied by a click, with its value on hover and focus. |
| `<TokenViewSwitch>` | None. Shows the grids of the page as cards or as tables of the same tokens. |
| `<TokenGrid>` | `list`, for wide samples. |
| `<TokenTable>` | `group`, such as `color` or `color.blue` (every token without it), or `names`, a list of custom properties; `type`. |
| `<ColorMatrix>` | `text` and `background`, lists of custom properties: every pair with its contrast. |

The `type` of a card, or of a table, is one of:

| `type` | Shows |
| --- | --- |
| `color`, `background` | The name and value in the color, or a swatch. |
| `border`, `shadow`, `radius`, `outline` | A box with it. |
| `size`, `family`, `weight`, `typography`, `line-height`, `letter-spacing` | A sample of text. |
| `spacing`, `breakpoint`, `border-width`, `stroke` | A bar or a line. A breakpoint is drawn at a tenth of its width. |
| `gap`, `padding`, `margin` | A diagram, with the space colored. |
| `columns`, `opacity`, `z-index`, `icon` | That many columns, a swatch over a checkerboard, stacked layers, an icon of that size. |
| `easing`, `duration`, `transition` | A button that moves a sample, and the curve of an easing. Nothing moves on its own, and the button is hidden with reduced motion. |

A card of a DTCG token takes its type from the `$type` of the token. A `dimension` is shown as `spacing` and a `number` has no preview: set `type` for the others, such as `radius` or `line-height`.

A card also shows what the browser computes: the pixels of a length, and, at the foot of a `background` card with a `color` card nested in it, the contrast of the two colors with the level of WCAG it reaches.

Tokens are listed in the order they are written in the files, and sRGB colors are shown in hexadecimal when that is exact.

## Themes and modes

`<TokenTable>` has a column for every context of the modifiers of a resolver. A card of a token follows the appearance of the site when a modifier has a `light` and a `dark` context.
