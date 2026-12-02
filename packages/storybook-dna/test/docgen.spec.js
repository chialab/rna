import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { buildDocgenPayload } from '../lib/docgen/build-docgen.js';
import { createDocgenProvider } from '../lib/docgen/docgen-worker.js';
import { firstMatch, ManifestManager } from '../lib/docgen/manifest-manager.js';
import { resolveManifestPaths } from '../lib/docgen/manifest-paths.js';
import { resolveRelativeImport, SourceManager } from '../lib/docgen/source-manager.js';

vi.mock('storybook/internal/node-logger', () => ({ logger: { warn: vi.fn(), debug: vi.fn() } }));

const projectDir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'project');
const previewFilePath = join(projectDir, '.storybook', 'preview.ts');

/**
 * @param {string} file
 * @param {string} title
 */
const entry = (file, title) =>
    /** @type {any} */ ({
        type: 'story',
        id: `${title.toLowerCase()}--default`,
        name: 'Default',
        title,
        importPath: join(projectDir, 'src', file),
        tags: [],
    });

/** @type {string} */
let tmp;
beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'storybook-dna-'));
});
afterEach(() => {
    rmSync(tmp, { recursive: true, force: true });
});

describe('resolveManifestPaths', () => {
    test('resolves the framework option relative to the config directory', () => {
        expect(resolveManifestPaths('/project/.storybook', { customElementsManifest: '../dist/a.json' })).toEqual([
            resolve('/project', 'dist', 'a.json'),
        ]);
        expect(
            resolveManifestPaths('/project/.storybook', { customElementsManifest: ['a.json', '../b.json'] })
        ).toEqual([resolve('/project', '.storybook', 'a.json'), resolve('/project', 'b.json')]);
    });

    test('reads the `customElements` field of the closest package.json', () => {
        expect(resolveManifestPaths(join(projectDir, '.storybook'))).toEqual([
            join(projectDir, 'custom-elements.json'),
        ]);
    });

    test('the framework option wins, even when empty', () => {
        expect(resolveManifestPaths(join(projectDir, '.storybook'), { customElementsManifest: [] })).toEqual([]);
    });
});

describe('ManifestManager', () => {
    test('finds the tags declared by the manifest files', async () => {
        const manager = new ManifestManager([join(projectDir, 'custom-elements.json')]);
        const found = /** @type {any} */ (await manager.find('my-button'));

        expect(found.declaration.description).toBe('From the manifest.');
        expect(found.manifestPath).toMatch(/custom-elements\.json$/);
        expect(await manager.find('other-element')).toMatchObject({ name: 'tag-not-found' });
    });

    test('reads a manifest again when it changes, and keeps the last valid version when it breaks', async () => {
        const path = join(tmp, 'custom-elements.json');
        /**
         * @param {string} content
         * @param {number} time
         */
        const write = (content, time) => {
            writeFileSync(path, content);
            utimesSync(path, time, time);
        };
        const manifest = (/** @type {string} */ description) =>
            JSON.stringify({
                schemaVersion: '2.1.0',
                modules: [
                    {
                        kind: 'javascript-module',
                        path: 'a.js',
                        declarations: [{ kind: 'class', name: 'A', tagName: 'x-a', description }],
                    },
                ],
            });
        const manager = new ManifestManager([path]);

        write(manifest('First'), 1000);
        expect(await manager.find('x-a')).toMatchObject({ declaration: { description: 'First' } });

        write(manifest('Second'), 2000);
        expect(await manager.find('x-a')).toMatchObject({ declaration: { description: 'Second' } });

        write('{', 3000);
        const found = /** @type {any} */ (await manager.find('x-a'));
        expect(found.declaration.description).toBe('Second');
        expect(found.warning).toContain('last valid version');
    });

    test('reports missing files', async () => {
        const manager = new ManifestManager([join(tmp, 'missing.json')]);
        expect(await manager.find('x-a')).toMatchObject({ name: 'tag-not-found' });
    });
});

describe('SourceManager', () => {
    test('resolves relative imports like TypeScript', () => {
        const importer = join(projectDir, 'src', 'button.stories.ts');
        expect(resolveRelativeImport('./my-button.js', importer)).toBe(join(projectDir, 'src', 'my-button.ts'));
        expect(resolveRelativeImport('./base', importer)).toBe(join(projectDir, 'src', 'base.ts'));
        expect(resolveRelativeImport('./missing.js', importer)).toBeNull();
    });

    test('generates the declarations from the modules imported by the story file, with inheritance', async () => {
        const manager = new SourceManager(previewFilePath);
        const found = /** @type {any} */ (
            await manager.find('my-button', { storyFilePath: join(projectDir, 'src', 'button.stories.ts') })
        );

        expect(found.declaration.name).toBe('MyButton');
        expect(found.declaration.description).toBe('A button.');
        expect(found.declaration.attributes.map((/** @type {any} */ attr) => attr.name)).toEqual(
            expect.arrayContaining(['label-text', 'disabled', 'size'])
        );
        expect(found.manifestPath).toMatch(/my-button\.ts$/);
    });

    test('reports the tags that are not defined by the imported modules', async () => {
        const manager = new SourceManager();
        expect(
            await manager.find('missing-element', { storyFilePath: join(projectDir, 'src', 'missing.stories.ts') })
        ).toMatchObject({ name: 'tag-not-found', message: expect.stringContaining('customElementsManifest') });
    });

    test('uses the manifests that imported packages declare in their package.json', async () => {
        mkdirSync(join(tmp, 'node_modules', 'lib'), { recursive: true });
        writeFileSync(
            join(tmp, 'node_modules', 'lib', 'package.json'),
            JSON.stringify({ name: 'lib', customElements: 'cem.json' })
        );
        writeFileSync(
            join(tmp, 'node_modules', 'lib', 'cem.json'),
            JSON.stringify({
                schemaVersion: '2.1.0',
                modules: [
                    {
                        kind: 'javascript-module',
                        path: 'a.js',
                        declarations: [{ kind: 'class', name: 'L', tagName: 'lib-el' }],
                    },
                ],
            })
        );
        writeFileSync(join(tmp, 'a.stories.js'), "import 'lib';\nexport default { component: 'lib-el' };\n");

        const found = await new SourceManager().find('lib-el', { storyFilePath: join(tmp, 'a.stories.js') });
        expect(found).toMatchObject({ declaration: { name: 'L' } });
    });
});

describe('buildDocgenPayload', () => {
    const resolver = firstMatch([new SourceManager(previewFilePath)]);

    test('builds the payload of the component of a CSF 3 story file', async () => {
        const payload = /** @type {any} */ (
            await buildDocgenPayload({ entry: entry('button.stories.ts', 'Button') }, { resolver })
        );

        expect(payload).toMatchObject({
            id: 'button',
            name: 'my-button',
            renderer: 'dna',
            // The docblock of the meta wins over the description of the element.
            description: 'Buttons docs from meta.',
        });
        expect(Object.keys(payload.argTypes)).toEqual(
            expect.arrayContaining(['label', 'disabled', 'size', 'attributes/label-text', 'slots/-'])
        );
        expect(payload.customElementsManifest.declaration.tagName).toBe('my-button');
    });

    test('builds the payload of the component of a CSF Factories story file', async () => {
        const payload = await buildDocgenPayload({ entry: entry('factory.stories.ts', 'Factory') }, { resolver });
        expect(payload).toMatchObject({ id: 'factory', name: 'my-button', description: 'A button.' });
    });

    test('skips story files without a component', async () => {
        expect(
            await buildDocgenPayload({ entry: entry('no-component.stories.ts', 'No component') }, { resolver })
        ).toBeUndefined();
    });

    test('reports a component that is not a tag name, or that is not found', async () => {
        expect(
            await buildDocgenPayload({ entry: entry('not-a-tag.stories.ts', 'Not a tag') }, { resolver })
        ).toMatchObject({ error: { name: 'component-not-a-tag' } });
        expect(await buildDocgenPayload({ entry: entry('missing.stories.ts', 'Missing') }, { resolver })).toMatchObject(
            { name: 'missing-element', error: { name: 'tag-not-found' } }
        );
    });
});

describe('createDocgenProvider', () => {
    test('prefers the manifest files over the sources', async () => {
        const provider = createDocgenProvider({
            manifestPaths: [join(projectDir, 'custom-elements.json')],
            previewFilePath,
        })(async () => undefined);
        const payload = /** @type {any} */ (await provider({ entry: entry('factory.stories.ts', 'Factory') }));

        expect(payload.description).toBe('From the manifest.');
        expect(Object.keys(payload.argTypes)).toEqual(['variant', 'attributes/variant']);
    });

    test('falls back to the sources for the tags that no manifest declares', async () => {
        const provider = createDocgenProvider({ manifestPaths: [join(tmp, 'empty.json')], previewFilePath })(
            async () => undefined
        );
        const payload = /** @type {any} */ (await provider({ entry: entry('factory.stories.ts', 'Factory') }));

        expect(payload.description).toBe('A button.');
    });
});
