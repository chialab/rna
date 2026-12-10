import { project as baseProject } from 'virtual:csf/project';
import { entries, importers } from 'virtual:vitepress-plugin-csf/index';
import { findStory } from '@chialab/vite-plugin-csf';
import { loadArgTypes, withElementArgTypes } from '@chialab/vite-plugin-csf/elements';

/**
 * @import { ComposedStory, Decorator } from '@chialab/vite-plugin-csf'
 */

/**
 * The stories of the site, for the frame and for the docs: composed with the project annotations and with the controls
 * of their elements, from the analysis of `@chialab/vite-plugin-cem`.
 */

const project = withElementArgTypes(baseProject);

/**
 * The story with the given id, composed.
 * @param {string} id
 * @param {Decorator[]} [decorators] Decorators of the project, in front of the ones of the project annotations: the
 * innermost of the project, around the decorators of the story and of its meta.
 * @returns {Promise<ComposedStory | undefined>}
 */
export function loadStory(id, decorators = []) {
    const annotations = decorators.length
        ? { ...project, decorators: [...decorators, ...(project.decorators ?? [])] }
        : project;
    return findStory(id, { entries, importers }, annotations, {
        onImport: (module) =>
            loadArgTypes([/** @type {{ default?: { component?: string } }} */ (module).default?.component]),
    });
}
