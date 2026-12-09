import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { describe, expect, test } from 'vitest';
import cemPlugin, { defaultTagNames } from '../lib/index.js';

/**
 * @typedef {(...args: unknown[]) => unknown} Hook
 */

/**
 * @param {import('vite').Plugin} plugin
 * @param {'resolveId' | 'load' | 'configResolved'} name
 * @returns {Hook}
 */
const hook = (plugin, name) => /** @type {Hook} */ (plugin[name]);

/**
 * A root with two modules: `base` defines `x-button`, `tabs` (which imports `base`) defines `x-tab`.
 * @returns {string}
 */
function fixture() {
    const root = mkdtempSync(join(tmpdir(), 'vite-plugin-cem-'));
    for (const name of ['base', 'tabs']) {
        mkdirSync(join(root, name));
    }
    writeFileSync(
        join(root, 'base/index.ts'),
        `export class Button extends HTMLElement {\n    label = '';\n}\ncustomElements.define('x-button', Button);\n`
    );
    writeFileSync(
        join(root, 'tabs/index.ts'),
        `import { Button } from 'base';\nexport class Tab extends Button {}\ncustomElements.define('x-tab', Tab);\n`
    );
    writeFileSync(join(root, 'main.ts'), `import './base/index.ts';\nimport './tabs/index.ts';\n`);
    return root;
}

/**
 * @param {string} fileName
 * @returns {string | undefined}
 */
const modulePath = (fileName) => fileName.match(/\/(base|tabs)\//)?.[1];

/**
 * Build the fixture with the plugin.
 * @param {string} root
 * @param {import('../lib/index.js').CemPluginOptions} options
 */
async function buildFixture(root, options) {
    await build({
        root,
        logLevel: 'silent',
        plugins: [cemPlugin(options)],
        build: {
            outDir: 'dist',
            lib: { entry: 'main.ts', formats: ['es'], fileName: 'main' },
            // `tabs` imports `base` by its package name.
            rolldownOptions: { external: ['base'] },
        },
    });
}

describe('split modules', () => {
    const root = fixture();
    /** @type {import('custom-elements-manifest').Package[]} */
    const manifests = [];
    const plugin = cemPlugin({
        sources: ['*/index.ts'],
        modulePath: (sourceFile) => modulePath(sourceFile.fileName),
        split: {
            'virtual:elements': (manifest) => {
                manifests.push(manifest);
                const paths = manifest.modules.map((module) => module.path);
                return { 'x-button': { label: 'Button', paths }, 'x-tab': { label: 'Tab', paths } };
            },
        },
    });
    hook(plugin, 'configResolved')({ root, command: 'serve' });

    test('resolves the module of the id and the module of every tag', () => {
        expect(hook(plugin, 'resolveId')('virtual:elements')).toBe('\0virtual:elements');
        expect(hook(plugin, 'resolveId')('virtual:elements/x-button')).toBe('\0virtual:elements/x-button');
        expect(hook(plugin, 'resolveId')('virtual:other')).toBeUndefined();
    });

    test('the module of the id lists the tags of the sources and imports their modules lazily', async () => {
        const code = /** @type {string} */ (await hook(plugin, 'load')('\0virtual:elements'));
        expect(code).toContain('export const keys = ["x-button","x-tab"];');
        expect(code).toContain('"x-button": () => import("virtual:elements/x-button")');
        // Without analyzing anything.
        expect(manifests).toHaveLength(0);
    });

    test('the module of a tag has its data, from its module and the modules it imports', async () => {
        const button = /** @type {string} */ (await hook(plugin, 'load')('\0virtual:elements/x-button'));
        expect(button).toBe(
            `export default JSON.parse(${JSON.stringify(JSON.stringify({ label: 'Button', paths: ['base'] }))});\n`
        );
        const tab = /** @type {string} */ (await hook(plugin, 'load')('\0virtual:elements/x-tab'));
        expect(tab).toContain(JSON.stringify(JSON.stringify({ label: 'Tab', paths: ['base', 'tabs'] })).slice(1, -1));
        expect(manifests).toHaveLength(2);
    });

    test('an unknown tag has no data', async () => {
        expect(await hook(plugin, 'load')('\0virtual:elements/x-other')).toBe('export default undefined;\n');
    });

    test('the api gives the manifest of all the sources, with the inherited members', async () => {
        const manifest = await /** @type {import('../lib/index.js').CemPluginApi} */ (plugin.api).manifest();
        expect(manifest.modules.map((module) => module.path)).toEqual(['base', 'tabs']);
        const tab = manifest.modules[1]?.declarations?.find((declaration) => declaration.name === 'Tab');
        expect(tab && 'members' in tab ? tab.members?.map((member) => member.name) : []).toContain('label');
    });
});

describe('build', () => {
    test('emits the manifest of the files of the build', async () => {
        const root = fixture();
        await buildFixture(root, {});
        const manifest = JSON.parse(readFileSync(join(root, 'dist/custom-elements.json'), 'utf8'));
        expect(manifest.modules.map((/** @type {{ path: string }} */ module) => module.path).sort()).toEqual([
            join(root, 'base/index.ts'),
            join(root, 'main.ts'),
            join(root, 'tabs/index.ts'),
        ]);
    });

    test('emits the manifest of the sources, with their module paths', async () => {
        const root = fixture();
        await buildFixture(root, {
            sources: ['*/index.ts'],
            modulePath: (sourceFile) => modulePath(sourceFile.fileName),
            fileName: 'elements.json',
        });
        const manifest = JSON.parse(readFileSync(join(root, 'dist/elements.json'), 'utf8'));
        expect(manifest.modules.map((/** @type {{ path: string }} */ module) => module.path)).toEqual(['base', 'tabs']);
    });

    test('emits no manifest with `fileName: false`', async () => {
        const root = fixture();
        await buildFixture(root, { fileName: false });
        expect(existsSync(join(root, 'dist/custom-elements.json'))).toBe(false);
    });
});

describe('defaultTagNames', () => {
    test('reads the tags of decorators and of define calls', () => {
        expect(
            defaultTagNames(`
@customElement('x-button')
class Button {}
customElements.define("x-tab", Tab);
define('x-menu', Menu);
document.createElement('x-other');
`)
        ).toEqual(['x-button', 'x-tab', 'x-menu']);
    });
});
