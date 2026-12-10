import { Component, customElement, property, type Template } from '@chialab/dna';
import * as styles from './styles.ts';

/**
 * Cards of the design tokens, for the docs of a theme: a custom property shown as what it is (a swatch, a shadow, a
 * radius, a sample of text…), with its name and its value, both copied by a click. The tokens are the ones of the page
 * (the `theme` stylesheet of the workbench).
 */

export type TokenType = 'color' | 'background' | 'shadow' | 'radius' | 'spacing' | 'size' | 'family' | 'weight';

const SAMPLE = 'Lorem ipsum dolor, sit amet consectetur adipisicing elit.';

/** The CSS property that shows a token of the given type, on the card (`--wb-token` for the bar of a spacing). */
const PROPERTIES: Record<TokenType, string> = {
    background: 'background',
    color: 'color',
    shadow: 'box-shadow',
    radius: 'border-radius',
    spacing: '--wb-token',
    size: 'font-size',
    family: 'font-family',
    weight: 'font-weight',
};

/** The types of tokens shown with a sample of text. */
const TYPOGRAPHY = new Set<TokenType>(['size', 'family', 'weight']);

/** A text that is copied by a click. */
const Copyable = ({ text }: { text: string }): Template => (
    <button
        type="button"
        title="Copy"
        class="wb:m-0 wb:block wb:w-full wb:max-w-full wb:cursor-copy wb:truncate wb:rounded wb:border-0 wb:bg-transparent wb:p-0 wb:text-left wb:font-mono wb:text-xs wb:text-inherit wb:hover:bg-current/10"
        onclick={() => navigator.clipboard.writeText(text)}>
        {text}
    </button>
);

/** `<DesignToken name="--color-primary" type="background" />`: the card of a design token. */
@customElement('wb-design-token')
export class DesignTokenElement extends Component {
    /** The custom property, `--color-primary`. */
    @property({ type: String }) name = '';
    /** How to show it. */
    @property({ type: String }) type?: TokenType;
    /** The value to show, in place of the computed one. */
    @property({ type: String }) value?: string;

    connectedCallback(): void {
        super.connectedCallback();
        // The card by the `type` attribute: a box without a type, for a spacing and for the swatches (background,
        // shadow, radius), a line for the typography, nothing around a color.
        styles.addClasses(
            this,
            'wb:flex wb:flex-col wb:gap-1 wb:text-sm wb:[&:is(:not([type]),[type=spacing],[type=background],[type=shadow])]:rounded-lg wb:[&:is(:not([type]),[type=spacing],[type=background],[type=shadow],[type=radius])]:border wb:[&:is(:not([type]),[type=spacing],[type=background],[type=shadow],[type=radius])]:p-2 wb:[&:is(:not([type]),[type=spacing],[type=background],[type=shadow])]:border-zinc-200 wb:[&[type=radius]]:border-zinc-300 wb:[&[type=radius]]:bg-zinc-100 wb:[&:is([type=background],[type=shadow],[type=radius])]:min-h-24 wb:[&:is([type=background],[type=shadow],[type=radius])]:justify-end wb:[&:is([type=size],[type=family],[type=weight])]:py-2'
        );
    }

    render(): Template {
        const value = this.value ?? getComputedStyle(this).getPropertyValue(this.name).trim();
        const property = this.type ? PROPERTIES[this.type] : undefined;
        if (property) {
            this.style.setProperty(property, `var(${this.name})`);
        }
        return (
            <>
                {this.type === 'spacing' ? <div class="wb:my-1 wb:h-(--wb-token) wb:bg-red-400" /> : null}
                {this.type && TYPOGRAPHY.has(this.type) ? (
                    <p class="wb:m-0 wb:text-[length:inherit] wb:leading-snug">{SAMPLE}</p>
                ) : null}
                {/* Over a swatch, a plate that is readable whatever its color. */}
                <div
                    class={
                        this.type === 'background'
                            ? 'wb:flex wb:w-full wb:min-w-0 wb:flex-col wb:rounded wb:bg-white/85 wb:p-1 wb:text-zinc-900'
                            : 'wb:flex wb:w-full wb:min-w-0 wb:flex-col wb:opacity-70'
                    }>
                    <Copyable text={this.name} />
                    {value ? <Copyable text={value} /> : null}
                </div>
                <slot />
            </>
        );
    }
}

/** `<TokenGrid list>`: a grid of design tokens, or a list when their samples are wide. */
@customElement('wb-token-grid')
export class TokenGridElement extends Component {
    /** The tokens are a list. */
    @property({ type: Boolean }) list = false;

    connectedCallback(): void {
        super.connectedCallback();
        // A grid, or a list with the `list` attribute.
        styles.addClasses(
            this,
            'wb:my-4 wb:[&:not([list])]:grid wb:[&:not([list])]:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] wb:[&:not([list])]:gap-4 wb:[&[list]]:flex wb:[&[list]]:flex-col wb:[&[list]]:divide-y wb:[&[list]]:divide-zinc-200'
        );
    }

    render(): Template {
        return <slot />;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'wb-design-token': DesignTokenElement;
        'wb-token-grid': TokenGridElement;
    }
}

/** `<DesignToken name="--color-primary" type="background" />`: the card of a design token. */
export const DesignToken = 'wb-design-token';
/** `<TokenGrid list>`: a grid (or a list) of design tokens. */
export const TokenGrid = 'wb-token-grid';
