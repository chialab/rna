/**
 * @import { Package } from 'custom-elements-manifest'
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { mergeCustomElementsManifests } from '@chialab/cem-analyzer/helpers';
import { glob, isDynamicPattern } from 'tinyglobby';

/**
 * Id of the virtual module that registers the manifests loaded from files into the preview.
 */
export const VIRTUAL_MANIFEST_ID = 'virtual:@chialab/storybook-dna-vite/custom-elements-manifest';

/**
 * @param {unknown} value
 * @returns {string[]}
 */
function toPathArray(value) {
    if (typeof value === 'string') {
        return [value];
    }
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
        return value;
    }
    return [];
}

/**
 * Finds the closest package.json starting from a directory.
 * @param {string} directory
 * @returns {string | null}
 */
function findPackageJson(directory) {
    let current = resolve(directory);
    while (true) {
        const candidate = join(current, 'package.json');
        if (existsSync(candidate)) {
            return candidate;
        }
        const parent = dirname(current);
        if (parent === current) {
            return null;
        }
        current = parent;
    }
}

/**
 * Resolves the paths of the Custom Elements Manifest files.
 *
 * The `customElementsManifest` framework option (paths or globs, relative to the Storybook config directory) wins.
 * When it is omitted, the `customElements` field of the closest package.json is used.
 * @param {string} configDir The Storybook config directory.
 * @param {{ customElementsManifest?: string | string[] }} [frameworkOptions]
 * @returns {Promise<string[]>}
 */
export async function resolveManifestPaths(configDir, frameworkOptions = {}) {
    /** @type {string[]} */
    let patterns;
    /** @type {string} */
    let cwd;
    if (frameworkOptions.customElementsManifest !== undefined) {
        patterns = toPathArray(frameworkOptions.customElementsManifest);
        cwd = configDir;
    } else {
        const packageJsonPath = findPackageJson(configDir);
        if (!packageJsonPath) {
            return [];
        }
        const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf8'));
        patterns = toPathArray(packageJson.customElements);
        cwd = dirname(packageJsonPath);
    }

    /** @type {Set<string>} */
    const paths = new Set();
    for (const pattern of patterns) {
        if (isDynamicPattern(pattern)) {
            for (const file of await glob(pattern, { cwd, absolute: true })) {
                paths.add(resolve(file));
            }
        } else {
            paths.add(isAbsolute(pattern) ? pattern : resolve(cwd, pattern));
        }
    }

    return Array.from(paths).sort();
}

/**
 * Loads Custom Elements Manifest files. Missing or invalid files are reported and skipped.
 * @param {string[]} paths
 * @param {(message: string) => void} [warn]
 * @returns {Promise<Package[]>}
 */
export async function loadManifests(paths, warn = console.warn) {
    /** @type {Package[]} */
    const manifests = [];
    for (const path of paths) {
        try {
            const manifest = JSON.parse(await readFile(path, 'utf8'));
            if (!Array.isArray(manifest?.modules)) {
                throw new Error('the manifest has no `modules` array');
            }
            manifests.push(manifest);
        } catch (err) {
            warn(`Unable to load the Custom Elements Manifest "${path}": ${/** @type {Error} */ (err).message}`);
        }
    }
    return manifests;
}

/**
 * Merges manifests into a single one.
 * @param {Package[]} manifests
 * @returns {Package | null}
 */
export function mergeManifests(manifests) {
    if (!manifests.length) {
        return null;
    }
    return manifests.reduce((acc, manifest) => mergeCustomElementsManifests(acc, manifest));
}

/**
 * Collects the tag names declared by manifests.
 * @param {Package[]} manifests
 * @returns {Set<string>}
 */
export function collectTagNames(manifests) {
    /** @type {Set<string>} */
    const tagNames = new Set();
    for (const manifest of manifests) {
        for (const mod of manifest.modules ?? []) {
            for (const declaration of mod.declarations ?? []) {
                const tagName = /** @type {{ tagName?: string }} */ (declaration).tagName;
                if (tagName) {
                    tagNames.add(tagName);
                }
            }
        }
    }
    return tagNames;
}
