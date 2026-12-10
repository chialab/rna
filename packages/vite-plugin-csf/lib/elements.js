import { load } from 'virtual:custom-elements';
import { buildArgTypesIndex } from './cem.js';

/**
 * @import { ArgTypes, ProjectAnnotations } from './types.js'
 */

/**
 * The controls of the elements loaded so far, by tag: `inferArgTypes` is synchronous.
 * @type {Map<string, ArgTypes | undefined>}
 */
const loaded = new Map();

/**
 * Load the controls of the given elements before composing their stories: the manifest of each element is a module of
 * `@chialab/vite-plugin-cem`, analyzed when it is first loaded.
 * @param {(string | undefined)[]} tags
 */
export async function loadArgTypes(tags) {
    await Promise.all(
        tags
            .filter((tag) => tag !== undefined && !loaded.has(tag))
            .map(async (tag) => {
                const key = /** @type {string} */ (tag);
                const manifest = await load(key);
                loaded.set(key, manifest ? buildArgTypesIndex(manifest)[key] : undefined);
            })
    );
}

/**
 * The project annotations with the controls of the elements, as loaded by `loadArgTypes`.
 * @param {ProjectAnnotations} project
 * @returns {ProjectAnnotations}
 */
export const withElementArgTypes = (project) => ({
    ...project,
    inferArgTypes: ({ component }) => (component ? loaded.get(component) : undefined),
});
