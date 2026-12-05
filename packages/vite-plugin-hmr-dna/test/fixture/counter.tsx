import { Component, customElement, listen, property } from '@chialab/dna';
import sheet from './counter.css' with { type: 'css' };

declare global {
    interface Window {
        counterEvaluations?: number;
    }
}

window.counterEvaluations = (window.counterEvaluations ?? 0) + 1;

@customElement('hmr-counter')
export class Counter extends Component {
    static globalStyles = [sheet, 'hmr-counter { display: block; outline-color: rgb(1, 1, 1); }'];

    @property({ type: Number }) count = 0;

    label() {
        return 'counter v1';
    }

    @listen('click', 'button')
    protected onButtonClick() {
        this.count++;
    }

    render() {
        return (
            <button type="button">
                {this.label()}: {this.count}
            </button>
        );
    }
}
