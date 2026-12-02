/**
 * @import { ArgTypesEnhancer } from 'storybook/internal/types'
 * @import { DnaRenderer } from './types.js'
 */
import { enhanceArgTypes } from 'storybook/internal/docs-tools';

/**
 * The argTypes of the components come from the docgen server, which reads the Custom Elements Manifest.
 * @type {ArgTypesEnhancer<DnaRenderer>[]}
 */
export const argTypesEnhancers = [enhanceArgTypes];
