/**
 * @import { DecoratorFunction } from 'storybook/internal/types'
 * @import { DnaRenderer } from './types.js'
 */
import { getSourceSnippetRuntime, SourceType } from 'storybook/internal/docs-tools';
import { sourceDecorator } from './docs/sourceDecorator.js';
// The docs blocks fill the snippets with the args changed by the controls in the preview.
import './docs/register-print-hole.js';

export { vnodeToString } from './docs/sourceDecorator.js';

/**
 * The source decorator generates the snippets in the preview only when the docgen server is off:
 * with the docgen server on, Storybook reads them from the story docs provider.
 * @type {DecoratorFunction<DnaRenderer>[]}
 */
export const decorators = getSourceSnippetRuntime() === 'preview' ? [sourceDecorator] : [];

export const parameters = {
    docs: {
        story: {
            inline: true,
        },
        source: {
            type: SourceType.DYNAMIC,
            language: 'html',
        },
    },
};
