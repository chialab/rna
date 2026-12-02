/**
 * @import { CustomElement, Package } from 'custom-elements-manifest'
 * @import { DocgenError } from 'storybook/internal/types'
 */
import { readFile, stat } from 'node:fs/promises';
import { relative } from 'node:path';
import { applyInheritance } from '@chialab/cem-analyzer/helpers';
import { logger } from 'storybook/internal/node-logger';

/**
 * @typedef {Object} FoundTag
 * @property {CustomElement} declaration The declaration of the custom element.
 * @property {string} manifestPath Path of the file that declares it, relative to the working directory.
 * @property {string} [warning] Set when the declaration comes from the last valid version of a manifest that failed to reload.
 */

/**
 * @typedef {Object} TagLookup
 * @property {string} storyFilePath Absolute path of the story file.
 */

/**
 * @typedef {{ find(tag: string, lookup: TagLookup): Promise<FoundTag | DocgenError> }} TagResolver
 */

/**
 * @param {string} path
 */
export const cwdRelative = (path) => relative(process.cwd(), path).replace(/\\/g, '/');

/**
 * Collects the custom element declarations of a manifest by tag name.
 * @param {Package} manifest
 * @returns {Map<string, CustomElement>}
 */
export function indexTags(manifest) {
    /** @type {Map<string, CustomElement>} */
    const tags = new Map();
    for (const mod of manifest.modules ?? []) {
        for (const declaration of mod.declarations ?? []) {
            const tagName = /** @type {CustomElement} */ (declaration).tagName;
            if (tagName && !tags.has(tagName)) {
                tags.set(tagName, /** @type {CustomElement} */ (declaration));
            }
        }
    }
    return tags;
}

/**
 * Reads a Custom Elements Manifest file, with the inheritance of its classes applied.
 * @param {string} path
 * @returns {Promise<Package>}
 */
export async function readManifest(path) {
    const manifest = JSON.parse(await readFile(path, 'utf8'));
    if (!Array.isArray(manifest?.modules)) {
        throw new Error('the manifest has no `modules` array');
    }
    applyInheritance(manifest);
    return manifest;
}

/**
 * Resolves tags from the Custom Elements Manifest files configured for the project.
 * A file is read again when it changes, so the docs follow the manifest during development.
 */
export class ManifestManager {
    /** @type {Map<string, { mtime: number, tags: Map<string, CustomElement>, error?: string }>} */
    #entries = new Map();

    /**
     * @param {string[]} manifestPaths Absolute paths of the manifest files.
     */
    constructor(manifestPaths) {
        this.manifestPaths = manifestPaths;
    }

    /**
     * @param {string} path
     * @returns {Promise<{ mtime: number, tags: Map<string, CustomElement>, error?: string }>}
     */
    async #load(path) {
        const current = this.#entries.get(path);
        let mtime;
        try {
            mtime = (await stat(path)).mtimeMs;
        } catch {
            if (!current?.error) {
                logger.warn(`Custom Elements Manifest not found: ${cwdRelative(path)}`);
            }
            const entry = { mtime: -1, tags: current?.tags ?? new Map(), error: 'not found' };
            this.#entries.set(path, entry);
            return entry;
        }
        if (current && current.mtime === mtime) {
            return current;
        }

        try {
            const entry = { mtime, tags: indexTags(await readManifest(path)) };
            this.#entries.set(path, entry);
            return entry;
        } catch (err) {
            const error = /** @type {Error} */ (err).message;
            logger.warn(`Unable to read the Custom Elements Manifest ${cwdRelative(path)}: ${error}`);
            const entry = { mtime, tags: current?.tags ?? new Map(), error };
            this.#entries.set(path, entry);
            return entry;
        }
    }

    /**
     * @param {string} tag
     * @returns {Promise<FoundTag | DocgenError>}
     */
    async find(tag) {
        for (const path of this.manifestPaths) {
            const entry = await this.#load(path);
            const declaration = entry.tags.get(tag);
            if (declaration) {
                return {
                    declaration,
                    manifestPath: cwdRelative(path),
                    ...(entry.error
                        ? {
                              warning: `The Custom Elements Manifest ${cwdRelative(path)} could not be reloaded (${entry.error}): showing its last valid version.`,
                          }
                        : {}),
                };
            }
        }

        return {
            name: 'tag-not-found',
            message: `No declaration for "${tag}" was found in the Custom Elements Manifest files: ${this.manifestPaths.map(cwdRelative).join(', ')}.`,
        };
    }
}

/**
 * Combines resolvers: the first one that finds the tag wins.
 * @param {TagResolver[]} resolvers
 * @returns {TagResolver}
 */
export function firstMatch(resolvers) {
    return {
        async find(tag, lookup) {
            /** @type {DocgenError[]} */
            const errors = [];
            for (const resolver of resolvers) {
                const result = await resolver.find(tag, lookup);
                if ('declaration' in result) {
                    return result;
                }
                errors.push(result);
            }
            return {
                name: 'tag-not-found',
                message: errors.map((error) => error.message).join('\n'),
            };
        },
    };
}
