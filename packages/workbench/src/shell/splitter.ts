import { Component, customElement, property } from '@chialab/dna';

/**
 * A vertical separator that resizes the panel next to it, with the pointer or the keyboard.
 * It does not move anything by itself: it reports the wanted `size` with a `sizechange` event.
 *
 * - `value`, `min`, `max`: current, minimum and maximum size of the panel, in pixels
 * - `direction`: `1` when dragging towards the right makes the panel bigger (panel on the left), `-1` otherwise
 */
@customElement('wb-splitter')
export class Splitter extends Component {
    @property({ type: Number }) value = 0;
    @property({ type: Number }) min = 0;
    @property({ type: Number }) max: number = Number.POSITIVE_INFINITY;
    @property({ type: Number }) direction: 1 | -1 = 1;

    /** Pointer and size at the start of a drag. */
    private dragStart?: { pointerId: number; x: number; value: number };

    private onPointerDown = (event: PointerEvent): void => {
        if (event.button !== 0 || this.dragStart) {
            return;
        }
        event.preventDefault();
        this.setPointerCapture(event.pointerId);
        this.dragStart = { pointerId: event.pointerId, x: event.clientX, value: this.value };
        this.closest('wb-app')?.setAttribute('data-resizing', '');
    };

    private onPointerMove = (event: PointerEvent): void => {
        if (event.pointerId === this.dragStart?.pointerId) {
            this.resize(this.dragStart.value + (event.clientX - this.dragStart.x) * this.direction);
        }
    };

    private onPointerEnd = (event: PointerEvent): void => {
        if (event.pointerId === this.dragStart?.pointerId) {
            this.end();
        }
    };

    private end(): void {
        this.dragStart = undefined;
        this.closest('wb-app')?.removeAttribute('data-resizing');
    }

    private resize(size: number): void {
        const clamped = Math.min(Math.max(size, this.min), this.max);
        if (clamped !== this.value) {
            this.dispatchEvent(new CustomEvent('sizechange', { detail: { size: clamped }, bubbles: true }));
        }
    }

    private onKeyDown = (event: KeyboardEvent): void => {
        const step = event.shiftKey ? 64 : 16;
        const move = { ArrowLeft: -step, ArrowRight: step }[event.key];
        if (move !== undefined) {
            this.resize(this.value + move * this.direction);
        } else if (event.key === 'Home' || event.key === 'End') {
            this.resize(event.key === 'Home' ? this.min : this.max);
        } else {
            return;
        }
        event.preventDefault();
    };

    connectedCallback(): void {
        super.connectedCallback();
        this.setAttribute('role', 'separator');
        this.setAttribute('aria-orientation', 'vertical');
        this.setAttribute('tabindex', '0');
        this.addEventListener('keydown', this.onKeyDown);
        this.addEventListener('pointerdown', this.onPointerDown);
        this.addEventListener('pointermove', this.onPointerMove);
        this.addEventListener('pointerup', this.onPointerEnd);
        this.addEventListener('pointercancel', this.onPointerEnd);
        this.addEventListener('lostpointercapture', this.onPointerEnd);
    }

    disconnectedCallback(): void {
        this.end();
        this.removeEventListener('keydown', this.onKeyDown);
        this.removeEventListener('pointerdown', this.onPointerDown);
        this.removeEventListener('pointermove', this.onPointerMove);
        this.removeEventListener('pointerup', this.onPointerEnd);
        this.removeEventListener('pointercancel', this.onPointerEnd);
        this.removeEventListener('lostpointercapture', this.onPointerEnd);
        super.disconnectedCallback();
    }

    render(): null {
        this.setAttribute('aria-valuenow', String(Math.round(this.value)));
        this.setAttribute('aria-valuemin', String(this.min));
        if (Number.isFinite(this.max)) {
            this.setAttribute('aria-valuemax', String(Math.round(this.max)));
        }
        return null;
    }
}
