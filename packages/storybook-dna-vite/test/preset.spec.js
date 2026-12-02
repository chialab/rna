import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { core, viteFinal } from '../lib/preset.js';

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
            {}
        );

        expect(config.optimizeDeps.include).toEqual([
            'existing',
            '@chialab/dna/jsx-runtime',
            '@chialab/dna/jsx-dev-runtime',
        ]);
        expect(config.optimizeDeps.exclude).toEqual(['@chialab/storybook-dna']);
        expect(config.plugins.map((/** @type {{ name: string }} */ plugin) => plugin.name)).toContain(
            'existing-plugin'
        );
    });
});
