/**
 * @import { CompatibleString, StorybookConfig as StorybookConfigBase } from 'storybook/internal/types';
 * @import { BuilderOptions, StorybookConfigVite } from '@storybook/builder-vite';
 * @import { DnaFrameworkOptions } from '@chialab/storybook-dna';
 */

/** @typedef {CompatibleString<'@chialab/storybook-dna-vite'>} FrameworkName */
/** @typedef {CompatibleString<'@storybook/builder-vite'>} BuilderName */
/** @typedef {{ builder?: BuilderOptions } & DnaFrameworkOptions} FrameworkOptions */
/** @typedef {{ framework: FrameworkName | { name: FrameworkName, options: FrameworkOptions }, core?: StorybookConfigBase['core'] & { builder?: BuilderName | { name: BuilderName, options: BuilderOptions } } }} StorybookConfigFramework */

/**
 * The interface for Storybook configuration in `main.ts` files.
 */
/** @typedef {Omit<StorybookConfigBase, keyof StorybookConfigVite | keyof StorybookConfigFramework> & StorybookConfigVite & StorybookConfigFramework} StorybookConfig */

export {};
