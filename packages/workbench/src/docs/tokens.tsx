import { Component, customElement, property, type Template } from '@chialab/dna';

/**
 * Cards of the design tokens, for the docs of a theme: a custom property shown as what it is (a swatch, a shadow, a
 * radius, a sample of text…), with its name and its value, both copied by a click. The tokens are the ones of the page
 * (the `theme` stylesheet of the workbench).
 */

export type TokenType = 'color' | 'background' | 'shadow' | 'radius' | 'spacing' | 'size' | 'family' | 'weight';

const SAMPLE = 'Lorem ipsum dolor, sit amet consectetur adipisicing elit.';

/** The CSS property that shows a token of the given type, on the card (`--wb-token` for a spacing, see `docs.css`). */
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
        class="wb-design-token-copy"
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

    render(): Template {
        const value = this.value ?? getComputedStyle(this).getPropertyValue(this.name).trim();
        const property = this.type ? PROPERTIES[this.type] : undefined;
        if (property) {
            this.style.setProperty(property, `var(${this.name})`);
        }
        return (
            <>
                {this.type === 'spacing' ? <div class="wb-design-token-bar" /> : null}
                {this.type && TYPOGRAPHY.has(this.type) ? <p class="wb-design-token-sample">{SAMPLE}</p> : null}
                <div class="wb-design-token-caption">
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
