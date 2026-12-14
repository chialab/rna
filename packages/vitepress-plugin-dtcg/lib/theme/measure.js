import { contrastOf } from '../values.js';

/**
 * The pixel of the given colors painted one over the other: the canvas reads every syntax of CSS and blends the
 * translucent ones.
 * @param {string[]} colors
 */
function paint(colors) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { willReadFrequently: true }));
    for (const color of colors) {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
    }
    return context.getImageData(0, 0, 1, 1).data;
}

/**
 * The contrast of the color of the text of an element with a swatch, `undefined` on a gradient, which has no one color.
 * @param {Element} text
 * @param {Element} swatch
 */
export function contrastIn(text, swatch) {
    const { backgroundColor, backgroundImage } = getComputedStyle(swatch);
    if (backgroundImage !== 'none') {
        return undefined;
    }
    const page = getComputedStyle(document.documentElement).getPropertyValue('--vp-c-bg').trim() || '#fff';
    const background = [page, backgroundColor];
    return contrastOf(paint(background), paint([...background, getComputedStyle(text).color]));
}

/**
 * The contrasts of the text colors nested in a swatch.
 * @param {Element} card
 */
export function swatchContrastsOf(card) {
    return Array.from(card.querySelectorAll(':scope > .vp-dtcg-token-color'), (text) => contrastIn(text, card)).filter(
        (ratio) => ratio !== undefined
    );
}

/**
 * The length in pixels that the browser computes for a card, from any expression of its token.
 * @param {Element} card
 * @param {string | undefined} type
 * @returns {string | undefined}
 */
export function pixelsOf(card, type) {
    let length;
    const probe = card.querySelector(':scope > .vp-dtcg-probe');
    if (probe) {
        length = getComputedStyle(probe).width;
    } else if (type === 'letter-spacing') {
        length = getComputedStyle(card).letterSpacing;
    } else if (type === 'size') {
        length = getComputedStyle(card).fontSize;
    } else if (type === 'radius') {
        length = getComputedStyle(card).borderTopLeftRadius;
    } else if (type === 'spacing') {
        const bar = card.querySelector(':scope > .vp-dtcg-bar');
        length = bar ? getComputedStyle(bar).height : undefined;
    }
    return length?.endsWith('px') ? length : undefined;
}
