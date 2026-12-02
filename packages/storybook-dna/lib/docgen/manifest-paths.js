import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { findFilesUp } from 'storybook/internal/common';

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
 * Resolves the absolute paths of the Custom Elements Manifest files, as the official web components framework does.
 *
 * The `customElementsManifest` framework option (paths relative to the Storybook config directory) wins.
 * When it is omitted, the `customElements` field of the closest `package.json` is used.
 * @param {string} configDir The Storybook config directory.
 * @param {{ customElementsManifest?: string | string[] }} [frameworkOptions]
 * @returns {string[]}
 */
export function resolveManifestPaths(configDir, frameworkOptions = {}) {
    if (frameworkOptions.customElementsManifest !== undefined) {
        return toPathArray(frameworkOptions.customElementsManifest).map((path) => resolve(configDir, path));
    }

    const packageJsonPath = findFilesUp(['package.json'], configDir)[0];
    if (!packageJsonPath) {
        return [];
    }

    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
    return toPathArray(packageJson.customElements).map((path) => resolve(dirname(packageJsonPath), path));
}
