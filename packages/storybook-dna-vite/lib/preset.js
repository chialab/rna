/**
 * @import { PresetProperty } from 'storybook/internal/types';
 * @import { BuilderName, StorybookConfig } from './types.js';
 */
import { dnaPlugins } from '@chialab/cem-analyzer';
import { hmrPlugin } from '@chialab/vite-plugin-hmr-dna';
import customElementsManifestPlugin from './plugins/CustomElementsManifest.js';

/**
 * @type {PresetProperty<'core', StorybookConfig>}
 */
export const core = {
    // Storybook resolves presets relative to its own package: use absolute specifiers.
    builder: /** @type {BuilderName} */ (/** @type {unknown} */ (import.meta.resolve('@storybook/builder-vite'))),
    renderer: import.meta.resolve('@chialab/storybook-dna/preset'),
};

/**
 * @type {StorybookConfig['viteFinal']}
 */
export const viteFinal = async (config) => {
    const { mergeConfig } = await import('vite');

    return mergeConfig(config, {
        optimizeDeps: {
            include: ['@chialab/dna/jsx-runtime', '@chialab/dna/jsx-dev-runtime'],
            exclude: ['@chialab/storybook-dna'],
        },
        plugins: [
            hmrPlugin(),
            customElementsManifestPlugin({
                renderer: '@chialab/storybook-dna',
                plugins: [...dnaPlugins],
            }),
        ],
    });
};
