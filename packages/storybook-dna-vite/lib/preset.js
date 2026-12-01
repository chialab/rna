/**
 * @import { PresetProperty } from 'storybook/internal/types';
 * @import { BuilderName, FrameworkOptions, StorybookConfig } from './types.js';
 */
import { dnaPlugins } from '@chialab/cem-analyzer';
import { hmrPlugin } from '@chialab/vite-plugin-hmr-dna';
import { loadPreviewOrConfigFile } from 'storybook/internal/common';
import { resolveManifestPaths, VIRTUAL_MANIFEST_ID } from './custom-elements-manifest.js';
import customElementsManifestPlugin, { customElementsManifestPreviewPlugin } from './plugins/CustomElementsManifest.js';

/**
 * @type {PresetProperty<'core', StorybookConfig>}
 */
export const core = {
    // Storybook resolves presets relative to its own package: use absolute specifiers.
    builder: /** @type {BuilderName} */ (/** @type {unknown} */ (import.meta.resolve('@storybook/builder-vite'))),
    renderer: import.meta.resolve('@chialab/storybook-dna/preset'),
};

/**
 * Registers the Custom Elements Manifest files into the preview.
 * The `bare` form prevents Storybook from resolving the virtual module as a file path.
 * @type {PresetProperty<'previewAnnotations'>}
 */
export const previewAnnotations = async (input = []) => [
    ...input,
    /** @type {any} */ ({ bare: VIRTUAL_MANIFEST_ID, absolute: '' }),
];

/**
 * @type {StorybookConfig['viteFinal']}
 */
export const viteFinal = async (config, options) => {
    const { mergeConfig } = await import('vite');
    const frameworkOptions = /** @type {FrameworkOptions} */ ((await options.presets.apply('frameworkOptions')) ?? {});
    const manifestPaths = await resolveManifestPaths(options.configDir, frameworkOptions);

    return mergeConfig(config, {
        optimizeDeps: {
            include: ['@chialab/dna/jsx-runtime', '@chialab/dna/jsx-dev-runtime'],
            exclude: ['@chialab/storybook-dna'],
        },
        plugins: [
            hmrPlugin(),
            customElementsManifestPreviewPlugin(loadPreviewOrConfigFile({ configDir: options.configDir })),
            customElementsManifestPlugin({
                renderer: '@chialab/storybook-dna',
                plugins: [...dnaPlugins],
                manifestPaths,
            }),
        ],
    });
};
