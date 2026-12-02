import { Component, property } from '@chialab/dna';
/** Base element. */
export class Base extends Component {
    /** Base size. */
    @property() size: 's' | 'm' = 'm';
}
