/**
 * The blocks of the MDX pages, `@chialab/vitepress-plugin-dtcg/blocks`: they write the components of the theme in the
 * markdown of the page.
 */

/** `<DesignToken name="--color-primary" type="background" />` or `<DesignToken token="color.brand" />`. */
export declare function DesignToken(props: {
    name?: string;
    token?: string;
    type?: string;
    value?: string;
    children?: unknown;
}): unknown;
/** `<Token name="--color-primary" type="color" />`: a design token cited in a sentence. */
export declare function Token(props: { name?: string; token?: string; type?: string }): unknown;
/** `<TokenGrid>…</TokenGrid>`: design tokens in a grid, or in a list. */
export declare function TokenGrid(props: { list?: boolean; children?: unknown }): unknown;
/**
 * `<TokenTable group="color" />`: the tokens of a group of the DTCG files.
 * `<TokenTable names={['--font-size-1']} type="size" />`: custom properties.
 */
export declare function TokenTable(props: { group?: string; names?: string[]; type?: string }): unknown;
/** `<ColorMatrix text={[…]} background={[…]} />`: the contrast of every text color on every background. */
export declare function ColorMatrix(props: { text: string[]; background: string[] }): unknown;
/** `<TokenViewSwitch />`: shows the grids of the page as cards or as tables. */
export declare function TokenViewSwitch(): unknown;
