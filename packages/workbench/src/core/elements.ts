import { load } from 'virtual:custom-elements';
import type { ArgTypes, ProjectAnnotations } from '@chialab/vite-plugin-csf';
import { buildArgTypesIndex } from '@chialab/vite-plugin-csf/cem';

/** The controls of the elements loaded so far, by tag: `inferArgTypes` is synchronous. */
const loaded = new Map<string, ArgTypes | undefined>();

/**
 * Load the controls of the given elements before composing their stories: the manifest of each element is a module of
 * `@chialab/vite-plugin-cem`, analyzed when it is first loaded.
 */
export async function loadArgTypes(tags: (string | undefined)[]): Promise<void> {
    await Promise.all(
        tags
            .filter((tag): tag is string => !!tag && !loaded.has(tag))
            .map(async (tag) => {
                const manifest = await load(tag);
                loaded.set(tag, manifest ? buildArgTypesIndex(manifest)[tag] : undefined);
            })
    );
}

/** The project annotations with the controls of the elements, as loaded by `loadArgTypes`. */
export const withElementArgTypes = (project: ProjectAnnotations): ProjectAnnotations => ({
    ...project,
    inferArgTypes: ({ component }) => (component ? loaded.get(component) : undefined),
});
