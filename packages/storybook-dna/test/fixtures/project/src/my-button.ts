import { customElement, property } from '@chialab/dna';
import { Base } from './base.js';
/**
 * A button.
 * @slot - The content.
 */
@customElement('my-button')
export class MyButton extends Base {
    /** The label. */
    @property({ attribute: 'label-text' }) label = 'Click';
    @property() disabled = false;
}
