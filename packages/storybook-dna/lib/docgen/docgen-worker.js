/**
 * @import { DocgenMiddleware } from 'storybook/internal/types'
 * @import { TagResolver } from './manifest-manager.js'
 */
import { createSourceFile } from '@chialab/cem-analyzer';
import { createLazyDocgenMiddleware } from 'storybook/internal/common';
import { logger } from 'storybook/internal/node-logger';
import { buildDocgenPayload } from './build-docgen.js';
import { firstMatch, ManifestManager } from './manifest-manager.js';
import { SourceManager } from './source-manager.js';

/**
 * @typedef {Object} DnaDocgenOptions
 * @property {string[]} manifestPaths Absolute paths of the Custom Elements Manifest files.
 * @property {string} [previewFilePath] Absolute path of the preview file, whose imports are analyzed too.
 */

/**
 * @param {string | undefined} previewFilePath
 * @param {boolean} hasManifest
 * @returns {Promise<SourceManager | undefined>}
 */
async function loadSourceManager(previewFilePath, hasManifest) {
    try {
        // Check that the parser used by the analyzer is available.
        await createSourceFile('check.js', '');
        return new SourceManager(previewFilePath);
    } catch (err) {
        (hasManifest ? logger.debug : logger.warn)(
            `DNA docgen cannot generate declarations from sources: ${/** @type {Error} */ (err).message}`
        );
        return undefined;
    }
}

/**
 * Creates the docgen provider of the DNA renderer, run by the Storybook docgen worker.
 *
 * Tags are looked up in the Custom Elements Manifest files first. The tags that no file declares are generated from
 * the sources reachable from the story file, so the docs work in development without a built manifest.
 * @param {DnaDocgenOptions} options
 * @returns {DocgenMiddleware}
 */
export const createDocgenProvider = ({ manifestPaths = [], previewFilePath } = { manifestPaths: [] }) =>
    createLazyDocgenMiddleware({
        createManager: async () => {
            const sources = await loadSourceManager(previewFilePath, manifestPaths.length > 0);
            /** @type {TagResolver[]} */
            const resolvers = [
                ...(manifestPaths.length > 0 ? [new ManifestManager(manifestPaths)] : []),
                ...(sources ? [sources] : []),
            ];
            return resolvers.length ? firstMatch(resolvers) : undefined;
        },
        extract: (resolver, input) => buildDocgenPayload(input, { resolver }),
    });
