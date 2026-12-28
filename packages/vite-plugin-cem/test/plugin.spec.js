import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, createBuilder, createRunnableDevEnvironment, createServer, normalizePath } from 'vite';
import { describe, expect, test } from 'vitest';
import cemPlugin, { defaultTagNames, ELEMENTS_ID, elementManifest } from '../lib/index.js';

/**
 * @typedef {(...args: unknown[]) => unknown} Hook
 */

/**
 * A hook of the plugin, called like the bundler does: only for the ids that its filter matches, if it has one.
 * @param {import('vite').Plugin} plugin
 * @param {'resolveId' | 'load' | 'configResolved'} name
 * @returns {Hook}
 */
const hook = (plugin, name) => {
    const value = /** @type {Hook | { filter?: { id?: RegExp }; handler: Hook }} */ (plugin[name]);
    if (typeof value === 'function') {
        return value;
    }
    const filter = value.filter?.id;
    return function (id, ...args) {
        return filter && !filter.test(String(id)) ? undefined : value.handler.call(this, id, ...args);
    };
};

/**
 * A root with two modules: `base` defines `x-button`, `tabs` (which imports `base`) defines `x-tab`.
 * @returns {string}
 */
function fixture() {
    // The real path: on Windows the temporary directory can be a short 8.3 path (`RUNNER~1`), not the one Vite resolves.
    const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'vite-plugin-cem-')));
    for (const name of ['base', 'tabs']) {
        mkdirSync(join(root, name));
    }
    writeFileSync(
        join(root, 'base/index.ts'),
        `/**\n * A button, not a </script>.\n */\nexport class Button extends HTMLElement {\n    label = '';\n}\ncustomElements.define('x-button', Button);\n`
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

describe('elements modules', () => {
    const root = fixture();
    const plugin = cemPlugin({
        sources: ['*/index.ts'],
        modulePath: (sourceFile) => modulePath(sourceFile.fileName),
    });
    hook(plugin, 'configResolved')({ root, command: 'serve' });

    /**
     * The default export of a module.
     * @param {string} id
     * @returns {Promise<import('custom-elements-manifest').Package | undefined>}
     */
    const exported = async (id) => {
        const code = /** @type {string} */ (await hook(plugin, 'load')(`\0${id}`));
        const value = code.match(/^export default (.*);\n$/)?.[1];
        return value === 'undefined' ? undefined : new Function(`return ${value}`)();
    };

    test('resolves the module of the elements and the module of every element', () => {
        expect(hook(plugin, 'resolveId')(ELEMENTS_ID)).toBe(`\0${ELEMENTS_ID}`);
        expect(hook(plugin, 'resolveId')(`${ELEMENTS_ID}/x-button`)).toBe(`\0${ELEMENTS_ID}/x-button`);
        expect(hook(plugin, 'resolveId')('virtual:other')).toBeUndefined();
    });

    test('the module of the elements lists the tags of the sources and imports their modules lazily', async () => {
        const code = /** @type {string} */ (await hook(plugin, 'load')(`\0${ELEMENTS_ID}`));
        expect(code).toContain('export const keys = ["x-button","x-tab"];');
        expect(code).toContain(`"x-button": () => import("${ELEMENTS_ID}/x-button")`);
    });

    test('the module that registers an element imports its manifest and keeps it for `loaded`', async () => {
        expect(hook(plugin, 'resolveId')(`${ELEMENTS_ID}/x-button?register`)).toBe(
            `\0${ELEMENTS_ID}/x-button?register`
        );
        const code = /** @type {string} */ (await hook(plugin, 'load')(`\0${ELEMENTS_ID}/x-button?register`));
        expect(code).toContain(`import manifest from "${ELEMENTS_ID}/x-button";`);
        expect(code).toContain('register("x-button", manifest);');
    });

    test('the module of an element is the manifest of its module, with its declaration and definition only', async () => {
        const button = await exported(`${ELEMENTS_ID}/x-button`);
        expect(button?.modules).toHaveLength(1);
        expect(button?.modules[0]?.path).toBe('base');
        expect(button?.modules[0]?.declarations?.map((declaration) => declaration.name)).toEqual(['Button']);
        expect(button?.modules[0]?.exports?.map((item) => item.kind)).toEqual(['custom-element-definition']);
    });

    test('the module of an element escapes the characters that would close a script', async () => {
        const code = /** @type {string} */ (await hook(plugin, 'load')(`\0${ELEMENTS_ID}/x-button`));
        expect(code).not.toContain('</script>');
        const button = await exported(`${ELEMENTS_ID}/x-button`);
        expect(button?.modules[0]?.declarations?.[0]?.description).toBe('A button, not a </script>.');
    });

    test('the declaration of an element has the members it inherits from the modules it imports', async () => {
        const tab = await exported(`${ELEMENTS_ID}/x-tab`);
        const declaration = tab?.modules[0]?.declarations?.[0];
        expect(tab?.modules[0]?.path).toBe('tabs');
        expect(
            declaration && 'members' in declaration ? declaration.members?.map((member) => member.name) : []
        ).toContain('label');
    });

    test('an unknown element has no module data', async () => {
        expect(await exported(`${ELEMENTS_ID}/x-other`)).toBeUndefined();
    });

    test('a malformed element id is an unknown element, not an error', async () => {
        expect(hook(plugin, 'resolveId')(`${ELEMENTS_ID}/%E0`)).toBe(`\0${ELEMENTS_ID}/%E0`);
        expect(await exported(`${ELEMENTS_ID}/%`)).toBeUndefined();
    });

    test('the api gives the manifest of all the sources, with the inherited members', async () => {
        const manifest = await /** @type {import('../lib/index.js').CemPluginApi} */ (plugin.api).manifest();
        expect(manifest.modules.map((module) => module.path)).toEqual(['base', 'tabs']);
        const tab = manifest.modules[1]?.declarations?.find((declaration) => declaration.name === 'Tab');
        expect(tab && 'members' in tab ? tab.members?.map((member) => member.name) : []).toContain('label');
    });
});

describe('internal members', () => {
    test('are not inherited from another module, and leave no trace in the manifest', async () => {
        const root = fixture();
        writeFileSync(
            join(root, 'tabs/index.ts'),
            `import { Button } from 'base';\nexport class Tab extends Button {\n    /** @internal */\n    declare label: string;\n}\ncustomElements.define('x-tab', Tab);\n`
        );
        const plugin = cemPlugin({
            root,
            sources: ['*/index.ts'],
            modulePath: (sourceFile) => modulePath(sourceFile.fileName),
        });
        const manifest = await /** @type {import('../lib/index.js').CemPluginApi} */ (plugin.api).manifest();
        const members = manifest.modules.map((module) => {
            const declaration = module.declarations?.[0];
            return declaration && 'members' in declaration ? declaration.members?.map((member) => member.name) : [];
        });
        expect(members[0]).toContain('label');
        expect(members[1] ?? []).not.toContain('label');
        expect(JSON.stringify(manifest)).not.toContain('ignoredMembers');
    });
});

describe('root', () => {
    test('is the folder of the globs of the sources, also when Vite has another root', async () => {
        const root = fixture();
        const plugin = cemPlugin({
            root,
            sources: ['*/index.ts'],
            modulePath: (sourceFile) => modulePath(sourceFile.fileName),
        });
        hook(plugin, 'configResolved')({ root: join(root, 'site'), command: 'serve' });
        const manifest = await /** @type {import('../lib/index.js').CemPluginApi} */ (plugin.api).manifest();
        expect(manifest.modules.map((module) => module.path)).toEqual(['base', 'tabs']);
    });
});

describe('use', () => {
    /**
     * An instance of the plugin for the fixture, that counts the sources it reads.
     * @param {string} root
     * @param {string[]} sources
     */
    const instance = (root, sources = ['*/index.ts']) => {
        const reads = { count: 0 };
        const plugin = cemPlugin({
            sources,
            modulePath: (sourceFile) => modulePath(sourceFile.fileName),
            filter: () => {
                reads.count++;
                return true;
            },
        });
        hook(plugin, 'configResolved')({ root, command: 'build' });
        return { api: /** @type {import('../lib/index.js').CemPluginApi} */ (plugin.api), reads };
    };

    test('analyzes the sources once, for both instances', async () => {
        const root = fixture();
        const site = instance(root);
        const pages = instance(root);
        pages.api.use(site.api);
        const manifest = await pages.api.manifest();
        expect(manifest.modules.map((module) => module.path)).toEqual(['base', 'tabs']);
        expect(await site.api.manifest()).toEqual(manifest);
        expect(site.reads.count).toBe(2);
        expect(pages.reads.count).toBe(0);
    });

    test('analyzes the sources again for other sources', async () => {
        const root = fixture();
        const site = instance(root);
        const pages = instance(root, ['base/index.ts']);
        pages.api.use(site.api);
        expect((await pages.api.manifest()).modules.map((module) => module.path)).toEqual(['base']);
        expect(pages.reads.count).toBe(1);
        expect(site.reads.count).toBe(0);
    });

    test('analyzes the sources once when two instances use each other', async () => {
        const root = fixture();
        const site = instance(root);
        const pages = instance(root);
        pages.api.use(site.api);
        site.api.use(pages.api);
        expect(await pages.api.manifest()).toEqual(await site.api.manifest());
        expect(site.reads.count + pages.reads.count).toBe(2);
    });
});

describe('entrypoint', () => {
    test('is the first file of a module that matches it, in the order of the paths', async () => {
        const root = fixture();
        mkdirSync(join(root, 'alpha'));
        writeFileSync(
            join(root, 'alpha/index.ts'),
            `export class Alpha extends HTMLElement {}\ncustomElements.define('x-alpha', Alpha);\n`
        );
        // One module for all the sources: every file matches the default entrypoint.
        const plugin = cemPlugin({ sources: ['*/index.ts'], modulePath: 'elements' });
        hook(plugin, 'configResolved')({ root, command: 'serve' });
        const manifest = await /** @type {import('../lib/index.js').CemPluginApi} */ (plugin.api).manifest();
        expect(manifest.modules.map((module) => module.path)).toEqual(['elements']);
        // The declarations and the exports of the entrypoint come first.
        expect(manifest.modules[0]?.declarations?.map((declaration) => declaration.name)).toEqual([
            'Alpha',
            'Button',
            'Tab',
        ]);
        expect(manifest.modules[0]?.exports?.map((item) => item.name)).toEqual(['Alpha', 'x-alpha']);
    });
});

describe('dev', () => {
    test('a change of a source, with the native path of the watcher, discards the analysis in every environment', async () => {
        const root = fixture();
        const plugin = cemPlugin({
            sources: ['*/index.ts'],
            modulePath: (sourceFile) => modulePath(sourceFile.fileName),
        });
        hook(plugin, 'configResolved')({ root, command: 'serve' });
        const watcher = Object.assign(new EventEmitter(), { add: () => {} });
        /** @type {unknown[]} */
        const invalidated = [];
        /** @type {unknown[]} */
        const sent = [];
        /** @type {string[]} */
        const evaluated = [];
        /**
         * The module graph of an environment, with a module of the elements.
         * @param {unknown} mod
         */
        const moduleGraph = (mod) => ({
            idToModuleMap: new Map([[`\0${ELEMENTS_ID}`, mod]]),
            getModuleById: (/** @type {string} */ id) => (id === `\0${ELEMENTS_ID}` ? mod : undefined),
            invalidateModule: (/** @type {unknown} */ item) => invalidated.push(item),
        });
        // The runner of the markdown evaluated the module of the elements and a page that imports it.
        const nodes = new Map([
            [`\0${ELEMENTS_ID}`, { id: `\0${ELEMENTS_ID}`, importers: new Set(['/page.mdx']) }],
            ['/page.mdx', { id: '/page.mdx', importers: new Set() }],
        ]);
        const client = {};
        const markdown = {};
        hook(
            plugin,
            'configureServer'
        )({
            watcher,
            environments: {
                client: {
                    config: { consumer: 'client' },
                    moduleGraph: moduleGraph(client),
                    hot: { send: (/** @type {unknown} */ payload) => sent.push(payload) },
                },
                ssr: {
                    config: { consumer: 'server' },
                    moduleGraph: { idToModuleMap: new Map(), getModuleById: () => undefined },
                },
                markdown: {
                    config: { consumer: 'server' },
                    moduleGraph: moduleGraph(markdown),
                    runner: {
                        evaluatedModules: {
                            getModuleById: (/** @type {string} */ id) => nodes.get(id),
                            invalidateModule: (/** @type {{ id: string }} */ node) => evaluated.push(node.id),
                        },
                    },
                },
            },
        });
        const load = async () => /** @type {string} */ (await hook(plugin, 'load')(`\0${ELEMENTS_ID}`));
        expect(await load()).toContain('export const keys = ["x-button","x-tab"];');

        const file = join(root, 'base/index.ts');
        writeFileSync(
            file,
            `${readFileSync(file, 'utf8')}customElements.define('x-link', class extends HTMLElement {});\n`
        );
        watcher.emit('change', file);
        expect(invalidated).toEqual([client, markdown]);
        expect(evaluated).toEqual([`\0${ELEMENTS_ID}`, '/page.mdx']);
        // The pages reload: they keep the controls of the elements they loaded.
        expect(sent).toEqual([{ type: 'full-reload' }]);
        expect(await load()).toContain('export const keys = ["x-button","x-link","x-tab"];');
    });
    test('a runnable environment evaluates the modules of the elements again after a change', async () => {
        const root = fixture();
        writeFileSync(
            join(root, 'page.js'),
            `import button from '${ELEMENTS_ID}/x-button';\nexport default button.modules[0].declarations[0].members.map((member) => member.name);\n`
        );
        const server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
            plugins: [
                cemPlugin({
                    sources: ['*/index.ts'],
                    modulePath: (sourceFile) => modulePath(sourceFile.fileName),
                    fileName: false,
                }),
            ],
            environments: {
                runner: {
                    consumer: 'server',
                    dev: { createEnvironment: (name, config) => createRunnableDevEnvironment(name, config) },
                },
            },
        });
        try {
            const { runner } = /** @type {import('vite').RunnableDevEnvironment} */ (server.environments.runner);
            expect((await runner.import(join(root, 'page.js'))).default).toEqual(['label']);
            const file = join(root, 'base/index.ts');
            writeFileSync(file, readFileSync(file, 'utf8').replace("label = '';", "label = '';\n    icon = '';"));
            server.watcher.emit('change', file);
            expect((await runner.import(join(root, 'page.js'))).default).toEqual(['icon', 'label']);
        } finally {
            await server.close();
        }
    });

    test('a server environment loads the manifests of the elements whose modules it imports', async () => {
        const root = fixture();
        writeFileSync(
            join(root, 'page.js'),
            `import './base/index.ts';\nimport { loaded } from '${ELEMENTS_ID}';\nexport default [loaded('x-button')?.modules[0]?.declarations?.[0]?.name, loaded('x-tab')];\n`
        );
        const plugin = cemPlugin({
            sources: ['*/index.ts'],
            modulePath: (sourceFile) => modulePath(sourceFile.fileName),
            fileName: false,
        });
        const server = await createServer({
            root,
            configFile: false,
            logLevel: 'silent',
            server: { middlewareMode: true, ws: false },
            plugins: [plugin],
            environments: {
                runner: {
                    consumer: 'server',
                    dev: { createEnvironment: (name, config) => createRunnableDevEnvironment(name, config) },
                },
            },
        });
        const globals = /** @type {Record<string, unknown>} */ (globalThis);
        const saved = { HTMLElement: globals.HTMLElement, customElements: globals.customElements };
        globals.HTMLElement ??= class {};
        globals.customElements ??= { define: () => {} };
        try {
            const { runner } = /** @type {import('vite').RunnableDevEnvironment} */ (server.environments.runner);
            // `x-tab` is not imported: its manifest is not loaded.
            expect((await runner.import(join(root, 'page.js'))).default).toEqual(['Button', undefined]);
        } finally {
            Object.assign(globals, saved);
            await server.close();
        }
        // The browser loads the manifests when it asks for them only.
        const transform = /** @type {{ handler: (this: unknown, code: string, id: string) => Promise<unknown> }} */ (
            plugin.transform
        );
        const code = readFileSync(join(root, 'base/index.ts'), 'utf8');
        const client = { environment: { config: { consumer: 'client' } } };
        expect(await transform.handler.call(client, code, join(root, 'base/index.ts'))).toBeNull();
    });

    test('a server build keeps the manifests of the elements of the modules imported for nothing but their definitions', async () => {
        const root = fixture();
        writeFileSync(
            join(root, 'page.js'),
            `import './base/index.ts';\nimport { loaded } from '${ELEMENTS_ID}';\nexport default () => loaded('x-button')?.modules[0]?.declarations?.[0]?.name;\n`
        );
        await build({
            root,
            logLevel: 'silent',
            plugins: [
                cemPlugin({
                    sources: ['*/index.ts'],
                    modulePath: (sourceFile) => modulePath(sourceFile.fileName),
                    fileName: false,
                }),
                {
                    // The modules of the elements without side effects: the build leaves them out.
                    name: 'no-side-effects',
                    transform: {
                        filter: { id: /\/base\// },
                        handler: () => ({ code: undefined, moduleSideEffects: false }),
                    },
                },
            ],
            build: { ssr: 'page.js', outDir: 'dist', rolldownOptions: { output: { entryFileNames: 'page.js' } } },
        });
        const output = readFileSync(join(root, 'dist/page.js'), 'utf8');
        expect(output).not.toContain('customElements.define');
        const page = await import(pathToFileURL(join(root, 'dist/page.js')).href);
        expect(page.default()).toBe('Button');
    });

    test('watches the sources outside the root, and matches the new and removed ones with the globs', async () => {
        const root = fixture();
        const app = join(root, 'app');
        mkdirSync(app);
        const plugin = cemPlugin({
            sources: ['../*/index.ts', '!../tabs/index.ts'],
            modulePath: (sourceFile) => modulePath(sourceFile.fileName),
        });
        hook(plugin, 'configResolved')({ root: app, command: 'serve' });
        /** @type {string[]} */
        const added = [];
        const watcher = Object.assign(new EventEmitter(), {
            add: (/** @type {string} */ path) => added.push(path),
        });
        let invalidated = 0;
        hook(
            plugin,
            'configureServer'
        )({
            watcher,
            environments: {
                client: {
                    config: { consumer: 'client' },
                    moduleGraph: {
                        idToModuleMap: new Map([[`\0${ELEMENTS_ID}`, {}]]),
                        getModuleById: () => ({}),
                        invalidateModule: () => invalidated++,
                    },
                    hot: { send: () => {} },
                },
            },
        });
        expect(added).toEqual([normalizePath(root)]);
        const load = async () => /** @type {string} */ (await hook(plugin, 'load')(`\0${ELEMENTS_ID}`));
        expect(await load()).toContain('export const keys = ["x-button"];');

        watcher.emit('change', join(root, 'main.ts'));
        watcher.emit('change', join(root, 'tabs/index.ts'));
        expect(invalidated).toBe(0);

        mkdirSync(join(root, 'menu'));
        writeFileSync(join(root, 'menu/index.ts'), `customElements.define('x-menu', class extends HTMLElement {});\n`);
        watcher.emit('add', join(root, 'menu/index.ts'));
        expect(invalidated).toBe(1);
        expect(await load()).toContain('export const keys = ["x-button","x-menu"];');
    });
});

describe('elementManifest', () => {
    test('keeps the module of the element, its declaration and its definition', () => {
        /** @type {import('custom-elements-manifest').Package} */
        const manifest = {
            schemaVersion: '2.1.0',
            modules: [
                {
                    kind: 'javascript-module',
                    path: 'a',
                    declarations: [
                        { kind: 'class', name: 'A', customElement: true, tagName: 'x-a' },
                        { kind: 'class', name: 'B', customElement: true, tagName: 'x-b' },
                        { kind: 'function', name: 'helper' },
                    ],
                    exports: [
                        { kind: 'js', name: 'A', declaration: { name: 'A' } },
                        { kind: 'custom-element-definition', name: 'x-a', declaration: { name: 'A' } },
                        { kind: 'custom-element-definition', name: 'x-b', declaration: { name: 'B' } },
                    ],
                },
            ],
        };
        expect(elementManifest(manifest, 'x-a')).toEqual({
            schemaVersion: '2.1.0',
            modules: [
                {
                    kind: 'javascript-module',
                    path: 'a',
                    declarations: [{ kind: 'class', name: 'A', customElement: true, tagName: 'x-a' }],
                    exports: [{ kind: 'custom-element-definition', name: 'x-a', declaration: { name: 'A' } }],
                },
            ],
        });
        expect(elementManifest(manifest, 'x-c')).toBeUndefined();
    });
});

describe('build', () => {
    test('emits the manifest of the files of the build', async () => {
        const root = fixture();
        await buildFixture(root, {});
        const manifest = JSON.parse(readFileSync(join(root, 'dist/custom-elements.json'), 'utf8'));
        // The paths are the ids of Vite, with `/` on Windows too.
        expect(manifest.modules.map((/** @type {{ path: string }} */ module) => module.path).sort()).toEqual(
            ['base/index.ts', 'main.ts', 'tabs/index.ts'].map((file) => normalizePath(join(root, file)))
        );
    });

    test('analyzes the files of a module from its entrypoint, then in the order of their paths', async () => {
        const root = fixture();
        mkdirSync(join(root, 'lib'));
        writeFileSync(join(root, 'lib/alpha.ts'), 'export const alpha = 1;\n');
        writeFileSync(join(root, 'lib/zeta.ts'), 'export const zeta = 2;\n');
        writeFileSync(join(root, 'lib/index.ts'), `export * from './alpha.ts';\nexport const main = 0;\n`);
        /** @param {string[]} entries */
        const manifestOf = async (entries) => {
            await build({
                root,
                logLevel: 'silent',
                plugins: [cemPlugin({ modulePath: 'lib' })],
                build: {
                    outDir: 'dist',
                    lib: {
                        entry: Object.fromEntries(entries.map((entry) => [entry, `lib/${entry}.ts`])),
                        formats: ['es'],
                    },
                },
            });
            return JSON.parse(readFileSync(join(root, 'dist/custom-elements.json'), 'utf8'));
        };
        // The files come in the order of the transforms of the build: the other files first here.
        const manifest = await manifestOf(['zeta', 'alpha', 'index']);
        expect(manifest.modules.map((/** @type {{ path: string }} */ module) => module.path)).toEqual(['lib']);
        // The exports of the module are the ones of its entrypoint.
        expect(manifest.modules[0].exports.map((/** @type {{ name: string }} */ item) => item.name)).toEqual([
            'alpha',
            'main',
        ]);
        expect(await manifestOf(['index', 'zeta', 'alpha'])).toEqual(manifest);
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

    test('groups the files with a mapping of native paths, with and without the sources', async () => {
        const root = fixture();
        // Native paths: with `\\` on Windows, where the ids of Vite and the paths of the globs have `/`.
        const mapping = {
            [join(root, 'base/index.ts')]: 'base',
            [join(root, 'tabs/index.ts')]: 'tabs',
            [join(root, 'main.ts')]: 'main',
        };
        await buildFixture(root, { modulePath: mapping });
        const manifest = JSON.parse(readFileSync(join(root, 'dist/custom-elements.json'), 'utf8'));
        expect(manifest.modules.map((/** @type {{ path: string }} */ module) => module.path).sort()).toEqual([
            'base',
            'main',
            'tabs',
        ]);
        await buildFixture(root, { sources: ['*/index.ts'], modulePath: mapping, fileName: 'elements.json' });
        const elements = JSON.parse(readFileSync(join(root, 'dist/elements.json'), 'utf8'));
        expect(elements.modules.map((/** @type {{ path: string }} */ module) => module.path)).toEqual(['base', 'tabs']);
    });

    test('analyzes the sources again after a change in watch mode, also outside the module graph', async () => {
        const root = fixture();
        // The build imports `base` only: `tabs` is not in its module graph.
        writeFileSync(join(root, 'main.ts'), `import './base/index.ts';\n`);
        const watcher = /** @type {import('vite').Rolldown.RolldownWatcher} */ (
            await build({
                root,
                logLevel: 'silent',
                plugins: [
                    cemPlugin({ sources: ['*/index.ts'], modulePath: (sourceFile) => modulePath(sourceFile.fileName) }),
                ],
                build: {
                    outDir: 'dist',
                    lib: { entry: 'main.ts', formats: ['es'], fileName: 'main' },
                    rolldownOptions: { external: ['base'] },
                    watch: {},
                },
            })
        );
        /** @returns {Promise<void>} */
        const built = () =>
            new Promise((resolve, reject) => {
                /** @param {import('vite').Rolldown.RolldownWatcherEvent} event */
                const listener = (event) => {
                    if (event.code === 'END' || event.code === 'ERROR') {
                        watcher.off('event', listener);
                        if (event.code === 'ERROR') {
                            reject(event.error);
                        } else {
                            resolve();
                        }
                    }
                };
                watcher.on('event', listener);
            });
        /** The tags of the manifest of the last build. */
        const tags = () =>
            JSON.parse(readFileSync(join(root, 'dist/custom-elements.json'), 'utf8')).modules.flatMap(
                (/** @type {import('custom-elements-manifest').Module} */ module) =>
                    module.declarations?.map((declaration) => ('tagName' in declaration ? declaration.tagName : ''))
            );
        try {
            await built();
            expect(tags()).toEqual(['x-button', 'x-tab']);
            const file = join(root, 'tabs/index.ts');
            writeFileSync(
                file,
                `${readFileSync(file, 'utf8')}export class Menu extends HTMLElement {}\ncustomElements.define('x-menu', Menu);\n`
            );
            await built();
            expect(tags().sort()).toEqual(['x-button', 'x-menu', 'x-tab']);
            // A source of the module graph.
            const base = join(root, 'base/index.ts');
            writeFileSync(
                base,
                `${readFileSync(base, 'utf8')}customElements.define('x-link', class extends HTMLElement {});\n`
            );
            await built();
            expect(tags().sort()).toEqual(['x-button', 'x-link', 'x-menu', 'x-tab']);
        } finally {
            await watcher.close();
        }
    });

    test('analyzes the sources once for all the environments, and emits their manifest with the client', async () => {
        const root = fixture();
        // A config file: every environment resolves it again, with new instances of the plugins.
        writeFileSync(
            join(root, 'vite.config.js'),
            `import { appendFileSync } from 'node:fs';
import cemPlugin from ${JSON.stringify(new URL('../lib/index.js', import.meta.url).href)};

const build = { emitAssets: true, rolldownOptions: { input: 'main.ts', external: ['base'] } };

export default {
    plugins: [
        cemPlugin({
            sources: ['*/index.ts'],
            modulePath: (sourceFile) => sourceFile.fileName.match(/\\/(base|tabs)\\//)?.[1],
            filter: (fileName) => {
                appendFileSync(${JSON.stringify(join(root, 'analyzed.txt'))}, \`\${fileName}\\n\`);
                return true;
            },
        }),
    ],
    build,
    environments: { ssr: { build: { ...build, outDir: 'dist/server' } } },
    builder: {
        async buildApp(builder) {
            await Promise.all(Object.values(builder.environments).map((env) => builder.build(env)));
        },
    },
};
`
        );
        const builder = await createBuilder({ root, logLevel: 'silent' });
        await builder.buildApp();
        expect(readFileSync(join(root, 'analyzed.txt'), 'utf8').trim().split('\n')).toHaveLength(2);
        const manifest = JSON.parse(readFileSync(join(root, 'dist/custom-elements.json'), 'utf8'));
        expect(manifest.modules.map((/** @type {{ path: string }} */ module) => module.path)).toEqual(['base', 'tabs']);
        expect(existsSync(join(root, 'dist/server/custom-elements.json'))).toBe(false);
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
