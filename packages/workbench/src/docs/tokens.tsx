import { Component, customElement, observe, property, type Template } from '@chialab/dna';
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
        class={styles.tokenCopy}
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

    /** The classes of the card, by its type. */
    private card = '';

    connectedCallback(): void {
        super.connectedCallback();
        this.typeChanged();
    }

    @observe('type')
    protected typeChanged(): void {
        styles.removeClasses(this, this.card);
        this.card = `${styles.tokenCard} ${this.type ? styles.tokenTypes[this.type] : styles.tokenFallback}`;
        styles.addClasses(this, this.card);
    }

    render(): Template {
        const value = this.value ?? getComputedStyle(this).getPropertyValue(this.name).trim();
        const property = this.type ? PROPERTIES[this.type] : undefined;
        if (property) {
            this.style.setProperty(property, `var(${this.name})`);
        }
        return (
            <>
                {this.type === 'spacing' ? <div class={styles.tokenBar} /> : null}
                {this.type && TYPOGRAPHY.has(this.type) ? <p class={styles.tokenSample}>{SAMPLE}</p> : null}
                <div class={this.type === 'background' ? styles.tokenPlate : styles.tokenCaption}>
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
        this.listChanged();
    }

    @observe('list')
    protected listChanged(): void {
        styles.removeClasses(this, `${styles.tokenGrid} ${styles.tokenList}`);
        styles.addClasses(this, this.list ? styles.tokenList : styles.tokenGrid);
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
