/// <reference path="../client.d.ts" />
import { entries, importers } from 'virtual:csf/index';
import { project } from 'virtual:csf/project';
import { findStory, mountStoryOf } from './mount.js';

/**
 * @import { ComposedStory } from './compose.js'
 * @import { MountedStory, MountStoryOptions } from './mount.js'
 */

/**
 * The stories of the project in a page, from the modules of the Vite plugin (`virtual:csf/index`, `virtual:csf/project`):
 * a page of any framework imports this module to load or mount a story by its id.
 */

/**
 * The story with the given id, composed with its meta and the project annotations.
 * @param {string} id
 * @returns {Promise<ComposedStory | undefined>}
 */
export function loadStory(id) {
    return findStory(id, { entries, importers }, project);
}

/**
 * Render the story with the given id into an element, with the adapter of the project.
 * @param {string} id
 * @param {HTMLElement} canvasElement
 * @param {MountStoryOptions} [options]
 * @returns {Promise<MountedStory>}
 */
export function mountStory(id, canvasElement, options) {
    return mountStoryOf(id, canvasElement, { entries, importers }, project, options);
}
