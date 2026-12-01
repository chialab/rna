/**
 * @import { StorybookConfig as StorybookConfigBase } from 'storybook/internal/types';
 * @import { BuilderOptions, StorybookConfigVite } from '@storybook/builder-vite';
 */

/** @typedef {'@chialab/storybook-dna-vite'} FrameworkName */
/** @typedef {'@storybook/builder-vite'} BuilderName */
/**
 * @typedef {Object} FrameworkOptions
 * @property {BuilderOptions} [builder] Options of the Vite builder.
 * @property {string | string[]} [customElementsManifest] Paths or globs of the Custom Elements Manifest files, relative to the
 * Storybook config directory. When omitted, the `customElements` field of the closest package.json is used.
 */
/** @typedef {{ framework: FrameworkName | { name: FrameworkName, options: FrameworkOptions }, core?: StorybookConfigBase['core'] & { builder?: BuilderName | { name: BuilderName, options: BuilderOptions } } }} StorybookConfigFramework */

/**
 * The interface for Storybook configuration in `main.ts` files.
 */
/** @typedef {Omit<StorybookConfigBase, keyof StorybookConfigVite | keyof StorybookConfigFramework> & StorybookConfigVite & StorybookConfigFramework} StorybookConfig */

export {};
