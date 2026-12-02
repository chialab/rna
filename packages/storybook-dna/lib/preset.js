/**
 * @import { PresetProperty } from 'storybook/internal/types'
 */
import { fileURLToPath } from 'node:url';

export {
    experimental_docgenProvider,
    experimental_storyDocsProvider,
    isDocgenProviderEnabled,
} from './docgen/preset.js';

/**
 * @param {string} specifier
 */
const resolveEntry = (specifier) => fileURLToPath(import.meta.resolve(specifier));

/** @type {PresetProperty<'previewAnnotations'>} */
export const previewAnnotations = async (input, options) => {
    const docsEnabled = Object.keys(await options.presets.apply('docs', {}, options)).length > 0;

    return [
        ...(input ?? []),
        resolveEntry('@chialab/storybook-dna/entry-preview'),
        resolveEntry('@chialab/storybook-dna/entry-preview-argtypes'),
        ...(docsEnabled ? [resolveEntry('@chialab/storybook-dna/entry-preview-docs')] : []),
    ];
};
