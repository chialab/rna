/**
 * @import { CssValue, Token } from './tokens.js'
 */

/**
 * @param {CssValue} value
 * @returns {string}
 */
export const textOf = (value) =>
    typeof value === 'string'
        ? value
        : Object.entries(value)
              .map(([property, part]) => `${property}: ${part}`)
              .join('; ');

/**
 * The tokens of a group, all of them without it.
 * @param {Token[]} tokens
 * @param {string} [group] `color`, or `color.brand`.
 */
export const groupOf = (tokens, group) =>
    group ? tokens.filter(({ id }) => id === group || id.startsWith(`${group}.`)) : tokens;

/**
 * A column for every context of the modifiers that change some of the tokens.
 * @param {Token[]} tokens
 */
export function contextsOf(tokens) {
    /** @type {Map<string, Set<string>>} */
    const modifiers = new Map();
    for (const { contexts = {} } of tokens) {
        for (const [modifier, values] of Object.entries(contexts)) {
            const names = modifiers.get(modifier) ?? new Set();
            for (const context of Object.keys(values)) {
                names.add(context);
            }
            modifiers.set(modifier, names);
        }
    }
    return [...modifiers].flatMap(([modifier, names]) =>
        [...names].map((context) => ({
            label: `${modifier}: ${context}`,
            /** @param {Token} token */
            valueOf: (token) => token.contexts?.[modifier]?.[context] ?? token.value,
        }))
    );
}

/**
 * The value of a token in the appearance of the site: the one of the `light` or `dark` context of the modifier that has
 * them.
 * @param {Token} token
 * @param {boolean} dark
 * @returns {CssValue}
 */
export function valueIn(token, dark) {
    const appearance = Object.values(token.contexts ?? {}).find((values) => 'light' in values && 'dark' in values);
    return appearance?.[dark ? 'dark' : 'light'] ?? token.value;
}

/**
 * The relative luminance of an sRGB color, as WCAG defines it.
 * @param {ArrayLike<number>} color The red, green and blue channels, from 0 to 255.
 */
function luminanceOf(color) {
    const [red = 0, green = 0, blue = 0] = Array.from(color, (channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * The contrast ratio of two opaque colors, cut to two decimals: rounded up, a ratio could pass a level it fails.
 * @param {ArrayLike<number>} first
 * @param {ArrayLike<number>} second
 */
export function contrastOf(first, second) {
    const [dark, light] = [luminanceOf(first), luminanceOf(second)].sort((a, b) => a - b);
    return Math.floor((((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)) * 100) / 100;
}

/**
 * The level of WCAG a text of the given contrast reaches.
 * @param {number} ratio
 */
export function levelOf(ratio) {
    if (ratio >= 7) {
        return 'AAA';
    }
    if (ratio >= 4.5) {
        return 'AA';
    }
    return ratio >= 3 ? 'AA large text only' : 'fails AA';
}

/** @type {Record<string, number[]>} */
const CURVES = {
    linear: [0, 0, 1, 1],
    ease: [0.25, 0.1, 0.25, 1],
    'ease-in': [0.42, 0, 1, 1],
    'ease-out': [0, 0, 0.58, 1],
    'ease-in-out': [0.42, 0, 0.58, 1],
};

/**
 * The control points of an easing function that is one Bézier curve, `undefined` for the others (`steps()`, `linear()`).
 * @param {string} easing
 * @returns {number[] | undefined}
 */
export function curveOf(easing) {
    const value = easing.trim();
    const points = /^cubic-bezier\((.*)\)$/.exec(value)?.[1]?.split(',').map(Number);
    if (points) {
        return points.length === 4 && points.every(Number.isFinite) ? points : undefined;
    }
    return CURVES[value];
}

/**
 * The sRGB colors of a CSS value written in hexadecimal, when that is exact: the others are left as they are.
 * @param {string} css
 */
export const hexColors = (css) =>
    css.replace(/rgb\(([\d.]+)% ([\d.]+)% ([\d.]+)%(?: \/ ([\d.]+))?\)/g, (color, red, green, blue, alpha) => {
        const channels = [red, green, blue].map((percent) => Number(percent) * 2.55);
        if (alpha !== undefined) {
            channels.push(Number(alpha) * 255);
        }
        if (channels.some((channel) => Math.abs(channel - Math.round(channel)) > 0.02)) {
            return color;
        }
        return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
    });
