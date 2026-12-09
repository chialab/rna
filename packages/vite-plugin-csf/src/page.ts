/// <reference path="../client.d.ts" />
import { entries, importers } from 'virtual:csf/index';
import { project } from 'virtual:csf/project';
import type { ComposedStory } from './compose.ts';
import { findStory, type MountedStory, type MountStoryOptions, mountStoryOf } from './mount.ts';

export type { MountedStory, MountStoryOptions };

/**
 * The stories of the project in a page, from the modules of the Vite plugin (`virtual:csf/index`, `virtual:csf/project`):
 * a page of any framework imports this module to load or mount a story by its id.
 */

/** The story with the given id, composed with its meta and the project annotations. */
export function loadStory(id: string): Promise<ComposedStory | undefined> {
    return findStory(id, { entries, importers }, project);
}

/** Render the story with the given id into an element, with the adapter of the project. */
export function mountStory(id: string, canvasElement: HTMLElement, options?: MountStoryOptions): Promise<MountedStory> {
    return mountStoryOf(id, canvasElement, { entries, importers }, project, options);
}
