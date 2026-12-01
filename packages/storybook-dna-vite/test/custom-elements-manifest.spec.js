import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import {
    collectTagNames,
    loadManifests,
    mergeManifests,
    resolveManifestPaths,
} from '../lib/custom-elements-manifest.js';

/**
 * @param {string} tagName
 * @param {string} [path]
 */
const manifestOf = (tagName, path = `${tagName}.js`) => ({
    schemaVersion: '1.0.0',
    modules: [
        {
            kind: /** @type {const} */ ('javascript-module'),
            path,
            declarations: [{ kind: /** @type {const} */ ('class'), name: 'Element', tagName, customElement: true }],
        },
    ],
});

/** @type {string} */
let root;
/** @type {string} */
let configDir;

beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'storybook-dna-cem-'));
    configDir = join(root, 'app', '.storybook');
    await mkdir(configDir, { recursive: true });
    await mkdir(join(root, 'app', 'manifests'), { recursive: true });
    await writeFile(join(root, 'app', 'package.json'), JSON.stringify({ customElements: 'manifests/a.json' }));
    await writeFile(join(root, 'app', 'manifests', 'a.json'), JSON.stringify(manifestOf('x-a')));
    await writeFile(join(root, 'app', 'manifests', 'b.cem.json'), JSON.stringify(manifestOf('x-b')));
    await writeFile(join(root, 'app', 'manifests', 'c.cem.json'), JSON.stringify(manifestOf('x-c')));
    await writeFile(join(root, 'app', 'manifests', 'invalid.json'), JSON.stringify({ nope: true }));
    await writeFile(join(root, 'app', 'manifests', 'broken.json'), '{');
});

afterAll(() => rm(root, { recursive: true, force: true }));

describe('resolveManifestPaths', () => {
    test('reads the customElements field of the closest package.json by default', async () => {
        expect(await resolveManifestPaths(configDir)).toEqual([join(root, 'app', 'manifests', 'a.json')]);
    });

    test('prefers the framework option, relative to the config directory', async () => {
        expect(await resolveManifestPaths(configDir, { customElementsManifest: '../manifests/b.cem.json' })).toEqual([
            join(root, 'app', 'manifests', 'b.cem.json'),
        ]);
    });

    test('supports lists and globs, without duplicates', async () => {
        expect(
            await resolveManifestPaths(configDir, {
                customElementsManifest: ['../manifests/*.cem.json', '../manifests/b.cem.json'],
            })
        ).toEqual([join(root, 'app', 'manifests', 'b.cem.json'), join(root, 'app', 'manifests', 'c.cem.json')]);
    });

    test('supports absolute paths', async () => {
        const path = join(root, 'app', 'manifests', 'a.json');
        expect(await resolveManifestPaths(configDir, { customElementsManifest: path })).toEqual([path]);
    });

    test('returns nothing when the option is an empty list or the package.json has no field', async () => {
        expect(await resolveManifestPaths(configDir, { customElementsManifest: [] })).toEqual([]);
        await mkdir(join(root, 'plain', '.storybook'), { recursive: true });
        await writeFile(join(root, 'plain', 'package.json'), '{}');
        expect(await resolveManifestPaths(join(root, 'plain', '.storybook'))).toEqual([]);
    });
});

describe('loadManifests', () => {
    test('loads valid manifests and reports the others', async () => {
        const warn = vi.fn();
        const manifests = await loadManifests(
            [
                join(root, 'app', 'manifests', 'a.json'),
                join(root, 'app', 'manifests', 'invalid.json'),
                join(root, 'app', 'manifests', 'broken.json'),
                join(root, 'app', 'manifests', 'missing.json'),
            ],
            warn
        );

        expect(manifests).toHaveLength(1);
        expect(warn).toHaveBeenCalledTimes(3);
        expect(warn.mock.calls[0][0]).toContain('has no `modules` array');
    });
});

describe('mergeManifests and collectTagNames', () => {
    test('merges manifests and collects their tag names', () => {
        expect(mergeManifests([])).toBeNull();

        const manifests = [manifestOf('x-a'), manifestOf('x-b')];
        expect(mergeManifests(manifests)?.modules).toHaveLength(2);
        expect(Array.from(collectTagNames(manifests))).toEqual(['x-a', 'x-b']);
    });
});
