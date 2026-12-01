import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { previewAnnotations } from '../lib/preset.js';

const libDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib');

/**
 * @param {Record<string, unknown>} docs
 */
const options = (docs) => /** @type {any} */ ({ presets: { apply: async () => docs } });

describe('preset', () => {
    test('adds the preview annotations', async () => {
        expect(await previewAnnotations(['a.js'], options({}))).toEqual(['a.js', join(libDir, 'entry-preview.js')]);
    });

    test('adds the docs annotations when the docs addon is enabled', async () => {
        expect(await previewAnnotations(undefined, options({ defaultName: 'Docs' }))).toEqual([
            join(libDir, 'entry-preview.js'),
            join(libDir, 'entry-preview-docs.js'),
        ]);
    });
});
