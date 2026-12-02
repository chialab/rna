/**
 * @import { DocgenProviderDescriptor, PresetProperty } from 'storybook/internal/types'
 * @import { DnaDocgenOptions } from './docgen-worker.js'
 * @import { DnaDocgenPayload } from './build-docgen.js'
 * @import { DnaFrameworkOptions } from '../public-types.js'
 */
import { fileURLToPath } from 'node:url';
import { loadPreviewOrConfigFile } from 'storybook/internal/common';
import { createWorkerGatedStoryDocsProvider, getService } from 'storybook/internal/core-server';
import { logger } from 'storybook/internal/node-logger';
import { resolveManifestPaths } from './manifest-paths.js';
import { buildStoryDocsPayload } from './story-docs.js';

/** Specifier of the module that Storybook's docgen worker imports. */
export const DOCGEN_WORKER_SPECIFIER = '@chialab/storybook-dna/internal/docgen-worker';

const docgenWorkerPath = () => fileURLToPath(import.meta.resolve(DOCGEN_WORKER_SPECIFIER));

/**
 * Registers the DNA docgen provider in Storybook's docgen worker.
 * @type {PresetProperty<'experimental_docgenProvider'>}
 */
export const experimental_docgenProvider = async (existing, options) => {
    const frameworkOptions = /** @type {DnaFrameworkOptions} */ (
        (await options.presets.apply('frameworkOptions')) ?? {}
    );
    /** @type {DocgenProviderDescriptor<DnaDocgenOptions>} */
    const descriptor = {
        moduleSpecifier: docgenWorkerPath(),
        options: {
            manifestPaths: resolveManifestPaths(options.configDir, frameworkOptions),
            previewFilePath: loadPreviewOrConfigFile({ configDir: options.configDir }),
        },
    };
    return [...(existing ?? []), descriptor];
};

/**
 * Enables the docgen server by default. The DNA provider reads the Custom Elements Manifest files and analyzes the
 * sources with `@chialab/cem-analyzer`, so it does not need the TypeScript compiler API.
 * Set `features.docgenServer: false` in the main file to turn it off.
 * @returns {Promise<boolean>}
 */
export const isDocgenProviderEnabled = async () => true;

let warnedMissingDocgenService = false;

/**
 * @param {string} componentId
 * @returns {Promise<DnaDocgenPayload | undefined>}
 */
const getDocgenPayload = async (componentId) => {
    try {
        return /** @type {DnaDocgenPayload | undefined} */ (
            await /** @type {any} */ (getService('core/docgen', { internal: true })).queries.docgen.loaded({
                id: componentId,
            })
        );
    } catch (err) {
        if (!warnedMissingDocgenService) {
            warnedMissingDocgenService = true;
            logger.warn(
                `DNA story snippets are unavailable: querying core/docgen failed. ${err instanceof Error ? err.message : String(err)}`
            );
        }
        return undefined;
    }
};

/**
 * Provides the source snippets of the stories when the docgen server is enabled.
 */
export const experimental_storyDocsProvider = createWorkerGatedStoryDocsProvider({
    label: 'DNA',
    docgenWorker: docgenWorkerPath(),
    build: (input) => buildStoryDocsPayload(input, { getDocgenPayload }),
    // Prints the args changed by the controls, so the snippets follow them.
    printHole: fileURLToPath(import.meta.resolve('@chialab/storybook-dna/internal/register-print-hole')),
});
