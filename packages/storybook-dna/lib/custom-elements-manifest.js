/**
 * @import { Package } from 'custom-elements-manifest'
 */
import { mergeCustomElementsManifests } from '@chialab/cem-analyzer/helpers';

/**
 * Retrieves the Custom Elements Manifest available to the preview, if any.
 * @returns {Package | undefined}
 */
export function getCustomElementsManifest() {
    return /** @type {Window} */ (/** @type {unknown} */ (globalThis)).__STORYBOOK_CUSTOM_ELEMENTS_MANIFEST__;
}

/**
 * Adds a Custom Elements Manifest to the one available to the preview. Declarations are merged by module path.
 * It is used by the `@chialab/storybook-dna-vite` framework: it is not meant to be called by applications, which
 * should provide their manifests with the `customElementsManifest` framework option.
 * @param {Package} manifest
 */
export function registerCustomElementsManifest(manifest) {
    const current = getCustomElementsManifest();
    /** @type {Window} */ (/** @type {unknown} */ (globalThis)).__STORYBOOK_CUSTOM_ELEMENTS_MANIFEST__ = current
        ? mergeCustomElementsManifests(current, manifest)
        : manifest;
}
