import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { experimental_docgenProvider, isDocgenProviderEnabled, previewAnnotations } from '../lib/preset.js';

const libDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib');
const projectDir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'project');

/**
 * @param {Record<string, unknown>} values
 */
const options = (values, configDir = join(projectDir, '.storybook')) =>
    /** @type {any} */ ({ configDir, presets: { apply: async (/** @type {string} */ name) => values[name] } });

describe('previewAnnotations', () => {
    test('adds the rendering and argTypes annotations', async () => {
        expect(await /** @type {any} */ (previewAnnotations)(['a.js'], options({ docs: {} }))).toEqual([
            'a.js',
            join(libDir, 'entry-preview.js'),
            join(libDir, 'entry-preview-argtypes.js'),
        ]);
    });

    test('adds the docs annotations when the docs addon is enabled', async () => {
        expect(
            await /** @type {any} */ (previewAnnotations)(undefined, options({ docs: { defaultName: 'Docs' } }))
        ).toEqual([
            join(libDir, 'entry-preview.js'),
            join(libDir, 'entry-preview-argtypes.js'),
            join(libDir, 'entry-preview-docs.js'),
        ]);
    });
});

describe('docgen server', () => {
    test('is enabled by default', async () => {
        expect(await isDocgenProviderEnabled()).toBe(true);
    });

    test('registers the docgen worker with the manifest paths and the preview file', async () => {
        const descriptors = await /** @type {any} */ (experimental_docgenProvider)(
            ['existing'],
            options({ frameworkOptions: { customElementsManifest: '../custom-elements.json' } })
        );

        expect(descriptors[0]).toBe('existing');
        expect(descriptors[1]).toEqual({
            moduleSpecifier: join(libDir, 'docgen', 'docgen-worker.js'),
            options: {
                manifestPaths: [join(projectDir, 'custom-elements.json')],
                previewFilePath: join(projectDir, '.storybook', 'preview.ts'),
            },
        });
    });
});
