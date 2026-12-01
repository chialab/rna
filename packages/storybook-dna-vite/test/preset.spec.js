import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { VIRTUAL_MANIFEST_ID } from '../lib/custom-elements-manifest.js';
import { core, previewAnnotations, viteFinal } from '../lib/preset.js';

describe('core', () => {
    test('resolves the builder and the renderer preset to existing files', () => {
        // Storybook resolves bare specifiers from its own package: they must be absolute.
        for (const specifier of [core.builder, core.renderer]) {
            expect(typeof specifier).toBe('string');
            expect(String(specifier)).toMatch(/^file:\/\//);
            expect(existsSync(fileURLToPath(String(specifier)))).toBe(true);
        }
        expect(String(core.builder)).toContain('builder-vite');
        expect(String(core.renderer)).toMatch(/storybook-dna[\\/]lib[\\/]preset\.js$/);
    });
});

describe('viteFinal', () => {
    test('merges the DNA optimizations and plugins into the config', async () => {
        const config = await /** @type {any} */ (viteFinal)(
            {
                optimizeDeps: { include: ['existing'] },
                plugins: [{ name: 'existing-plugin' }],
            },
            { configDir: tmpdir(), presets: { apply: async () => ({ customElementsManifest: [] }) } }
        );

        expect(config.optimizeDeps.include).toEqual([
            'existing',
            '@chialab/dna/jsx-runtime',
            '@chialab/dna/jsx-dev-runtime',
        ]);
        expect(config.optimizeDeps.exclude).toEqual(['@chialab/storybook-dna']);
        expect(config.plugins.map((/** @type {{ name: string }} */ plugin) => plugin.name)).toEqual(
            expect.arrayContaining(['existing-plugin', 'vite:storybook-cem', 'vite:storybook-cem-preview'])
        );
    });
});

describe('previewAnnotations', () => {
    test('adds the virtual module registering the manifests, as a bare specifier', async () => {
        const annotations = await /** @type {any} */ (previewAnnotations)(['other.js'], {});

        expect(annotations).toEqual(['other.js', { bare: VIRTUAL_MANIFEST_ID, absolute: '' }]);
    });
});
