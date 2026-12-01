import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dnaPlugins } from '@chialab/cem-analyzer';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { VIRTUAL_MANIFEST_ID } from '../lib/custom-elements-manifest.js';
import { customElementsManifestPlugin } from '../lib/index.js';
import { customElementsManifestPreviewPlugin } from '../lib/plugins/CustomElementsManifest.js';

describe('generate custom elements manifest', () => {
    test('DNA module', async () => {
        const plugin = customElementsManifestPlugin({
            renderer: '@chialab/storybook-dna',
            plugins: [...dnaPlugins],
        });

        const transform =
            /** @type {{ handler: (code: string, id: string) => Promise<{ code: string } | undefined> }} */ (
                plugin.transform
            );
        const result = await transform.handler(
            `import { customElement, Component, property } from '@chialab/dna';

@customElement('dna-test')
export class Test extends Component {
    @property({
        attribute: 'test-prop',
    }) testProp?: string;
}
`,
            'Test.ts'
        );

        expect(result).toBeDefined();
        expect(result?.code).toMatchSnapshot();
    });
});

describe('manifest files', () => {
    const source = `import { customElement, Component } from '@chialab/dna';

@customElement('dna-from-source')
export class FromSource extends Component {}

@customElement('dna-from-file')
export class FromFile extends Component {}
`;

    /**
     * @param {string[]} manifestPaths
     */
    async function setup(manifestPaths) {
        const plugin = /** @type {any} */ (
            customElementsManifestPlugin({
                renderer: '@chialab/storybook-dna',
                plugins: [...dnaPlugins],
                manifestPaths,
            })
        );
        await plugin.buildStart();

        return plugin;
    }

    /** @type {string} */
    let directory;
    /** @type {string} */
    let manifestPath;

    beforeAll(async () => {
        directory = await mkdtemp(join(tmpdir(), 'storybook-dna-cem-plugin-'));
        manifestPath = join(directory, 'custom-elements.json');
        await writeFile(
            manifestPath,
            JSON.stringify({
                schemaVersion: '1.0.0',
                modules: [
                    {
                        kind: 'javascript-module',
                        path: 'file.js',
                        declarations: [
                            { kind: 'class', name: 'FromFile', tagName: 'dna-from-file', customElement: true },
                        ],
                    },
                ],
            })
        );
    });

    afterAll(() => rm(directory, { recursive: true, force: true }));

    test('resolves and loads the virtual module registering the manifests', async () => {
        const plugin = await setup([manifestPath]);
        const id = plugin.resolveId(VIRTUAL_MANIFEST_ID);
        expect(id).toBe(`\0${VIRTUAL_MANIFEST_ID}`);
        expect(plugin.resolveId('other')).toBeUndefined();

        const code = plugin.load(id);
        expect(code).toContain("from '@chialab/storybook-dna/custom-elements-manifest'");
        expect(code).toContain('registerCustomElementsManifest({');
        expect(code).toContain('dna-from-file');
        expect(plugin.load('other')).toBeUndefined();
    });

    test('registers nothing when there are no manifest files', async () => {
        const plugin = await setup([]);

        expect(plugin.load(`\0${VIRTUAL_MANIFEST_ID}`)).not.toContain('registerCustomElementsManifest(');
    });

    test('does not register the elements declared by the manifest files again', async () => {
        const plugin = await setup([manifestPath]);
        const result = await plugin.transform.handler(source, 'Elements.ts');

        expect(result.code).toContain("from '@chialab/storybook-dna/custom-elements-manifest'");
        expect(result.code).toContain('dna-from-source');
        expect(result.code).not.toContain('"tagName":"dna-from-file"');
    });

    test('registers every element when there are no manifest files', async () => {
        const plugin = await setup([]);
        const result = await plugin.transform.handler(source, 'Elements.ts');

        expect(result.code).toContain('"tagName":"dna-from-source"');
        expect(result.code).toContain('"tagName":"dna-from-file"');
    });

    test('skips modules whose elements are all declared by the manifest files', async () => {
        const plugin = await setup([manifestPath]);
        const result = await plugin.transform.handler(
            `import { customElement, Component } from '@chialab/dna';\n@customElement('dna-from-file')\nexport class FromFile extends Component {}\n`,
            'FromFile.ts'
        );

        expect(result).toBeUndefined();
    });
});

describe('preview plugin', () => {
    test('imports the virtual module in the preview file only', () => {
        const plugin = /** @type {any} */ (customElementsManifestPreviewPlugin('/project/.storybook/preview.ts'));

        expect(plugin.transform('export default {};', '/project/.storybook/preview.ts').code).toBe(
            `import '${VIRTUAL_MANIFEST_ID}';\nexport default {};`
        );
        expect(plugin.transform('export default {};', '/project/.storybook/preview.ts?t=1').code).toContain(
            VIRTUAL_MANIFEST_ID
        );
        expect(plugin.transform('export default {};', '/project/src/other.ts')).toBeUndefined();
    });

    test('does nothing without a preview file', () => {
        const plugin = /** @type {any} */ (customElementsManifestPreviewPlugin(undefined));

        expect(plugin.transform('export default {};', '/project/.storybook/preview.ts')).toBeUndefined();
    });
});
