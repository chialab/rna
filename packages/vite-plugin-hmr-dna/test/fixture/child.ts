import { customElement } from '@chialab/dna';
import { Counter } from './counter.tsx';

@customElement('hmr-child')
export class Child extends Counter {
    label() {
        return `child of ${super.label()}`;
    }
}
