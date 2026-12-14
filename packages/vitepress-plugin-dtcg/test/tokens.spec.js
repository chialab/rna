import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadTokens } from '../lib/tokens.js';
import { contextsOf, contrastOf, curveOf, groupOf, hexColors, levelOf, valueIn } from '../lib/values.js';

const root = fileURLToPath(new URL('./fixture', import.meta.url));

describe('loadTokens', () => {
    it('resolves the aliases and the contexts of a resolver, and lists every file it reads', async () => {
        const { tokens, files } = await loadTokens(['app.resolver.json'], root);
        const brand = tokens.find(({ id }) => id === 'color.brand');
        expect(brand).toEqual({
            id: 'color.brand',
            type: 'color',
            value: '#003366',
            description: 'Primary | actions',
            aliasOf: 'color.blue.900',
        });
        const surface = tokens.find(({ id }) => id === 'color.surface');
        expect(surface?.contexts).toEqual({ theme: { light: '#ffffff', dark: '#000000' } });
        expect(surface && valueIn(surface, true)).toBe('#000000');
        expect(files.map((file) => file.split(/[\\/]/).pop()).sort()).toEqual([
            'app.resolver.json',
            'base.tokens.json',
            'dark.tokens.json',
            'light.tokens.json',
        ]);
    });

    it('merges token files, in the order they are written, with their descriptions and deprecations', async () => {
        const { tokens } = await loadTokens(['base.tokens.json', 'light.tokens.json'], root);
        expect(tokens.map(({ id }) => id)).toEqual([
            'color.blue.100',
            'color.blue.900',
            'color.fade',
            'color.brand',
            'color.legacy',
            'space.md',
            'type.body',
            'color.surface',
        ]);
        expect(tokens.find(({ id }) => id === 'color.legacy')).toMatchObject({
            deprecated: 'Use color.brand.',
            aliasOf: 'color.blue.100',
            value: 'rgb(80% 90% 100%)',
        });
        expect(tokens.find(({ id }) => id === 'color.brand')?.description).toBe('Primary | actions');
        expect(tokens.find(({ id }) => id === 'type.body')?.value).toMatchObject({ 'font-size': '1rem' });
        expect(contextsOf(tokens)).toEqual([]);
        expect(groupOf(tokens, 'color.blue').map(({ id }) => id)).toEqual(['color.blue.100', 'color.blue.900']);
    });

    it('reads nothing without files, and fails on an alias of a missing token', async () => {
        expect(await loadTokens([], root)).toEqual({ tokens: [], files: [] });
        await expect(loadTokens(['missing.tokens.json'], root)).rejects.toThrow();
    });
});

describe('the contrast of two colors', () => {
    it('is the ratio of WCAG, never rounded up to a level it does not reach', () => {
        expect(contrastOf([0, 0, 0], [255, 255, 255])).toBe(21);
        expect(contrastOf([255, 255, 255], [0x77, 0x77, 0x77])).toBe(4.47);
        expect([7, 4.5, 4.47, 2.9].map(levelOf)).toEqual(['AAA', 'AA', 'AA large text only', 'fails AA']);
    });
});

describe('the curve of an easing function', () => {
    it('is the one of a Bézier curve, by name or by its points', () => {
        expect(curveOf('ease-out')).toEqual([0, 0, 0.58, 1]);
        expect(curveOf(' cubic-bezier(0.4, 0, 0.2, 1) ')).toEqual([0.4, 0, 0.2, 1]);
        expect(curveOf('steps(4)')).toBeUndefined();
    });
});

describe('the colors of a CSS value', () => {
    it('are written in hexadecimal when that is exact', () => {
        expect(hexColors('0px 1px rgb(100% 49.02% 0%), rgb(0% 0% 0% / 0.8)')).toBe('0px 1px #ff7d00, #000000cc');
        expect(hexColors('rgb(0% 0% 0% / 0.25)')).toBe('rgb(0% 0% 0% / 0.25)');
    });
});
