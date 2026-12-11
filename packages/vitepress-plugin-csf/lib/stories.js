import { entries, importers } from 'virtual:csf/index';
import { project as baseProject } from 'virtual:csf/project';
import { findStory, metaOf } from '@chialab/vite-plugin-csf';
import { loadArgTypes, withElementArgTypes } from '@chialab/vite-plugin-csf/elements';

/**
 * @import { ComposedStory, Decorator, ProjectAnnotations } from '@chialab/vite-plugin-csf'
 */

/**
 * The stories of the site, for the frame and for the docs: composed with the project annotations and with the controls
 * of their elements, from the analysis of `@chialab/vite-plugin-cem`.
 */

const withControls = withElementArgTypes;

/**
 * The story with the given id, composed. The stories of CSF 4 are composed with the annotations of their preview, the
 * ones of CSF 3 with the project of the site: both get the controls of their element and the decorators of the site.
 * @param {string} id
 * @param {Decorator[] | ((project: ProjectAnnotations) => Decorator[])} [decorators] Decorators of the site, in front
 * of the ones of the project annotations: the innermost of the project, around the decorators of the story and of its
 * meta. A function gets the annotations the story is composed with, to read its adapter.
 * @returns {Promise<ComposedStory | undefined>}
 */
export function loadStory(id, decorators = []) {
    return findStory(id, { entries, importers }, baseProject, {
        transformProject: (project) => {
            const extra = typeof decorators === 'function' ? decorators(project) : decorators;
            return withControls(
                extra.length ? { ...project, decorators: [...extra, ...(project.decorators ?? [])] } : project
            );
        },
        onImport: (module) => loadArgTypes([metaOf(module)?.component]),
    });
}
