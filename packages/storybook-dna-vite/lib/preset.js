/**
 * @import { PresetProperty } from 'storybook/internal/types';
 * @import { StorybookConfig } from './types.js';
 */
import { hmrPlugin } from '@chialab/vite-plugin-hmr-dna';

/**
 * @type {PresetProperty<'core', StorybookConfig>}
 */
export const core = {
    builder: import.meta.resolve('@storybook/builder-vite'),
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
        plugins: [hmrPlugin()],
    });
};
