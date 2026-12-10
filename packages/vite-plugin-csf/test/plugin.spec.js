import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, createServer, normalizePath } from 'vite';
import { describe, expect, test, vi } from 'vitest';
import csfPlugin from '../lib/plugin.js';

const STORIES = `export default { title: 'Button' };\nexport const Primary = {};\n`;

/** The plugin on a root with one stories module, its index loaded by a fake dev server. */
async function setup() {
    const root = mkdtempSync(join(tmpdir(), 'csf-plugin-'));
    const file = join(root, 'button.stories.ts');
    writeFileSync(file, STORIES);
    const plugin = csfPlugin();
    plugin.configResolved({ root });
    const watcher = new EventEmitter();
    const moduleGraph = { getModuleById: () => ({}), invalidateModule: vi.fn() };
    const server = {
        watcher,
        environments: { client: { moduleGraph }, ssr: { moduleGraph } },
        ws: { send: vi.fn() },
    };
    plugin.configureServer(server);
    await plugin.load.handler.call({}, '\0virtual:csf/index?glob=*.stories.ts');
    return { file, watcher, server, moduleGraph };
}

describe('index in dev', () => {
    test('a change of the code that leaves the stories as they are does not reload the pages', async () => {
        const { file, watcher, server } = await setup();
        writeFileSync(file, `${STORIES}// A comment.\n`);
        watcher.emit('change', file);
        expect(server.ws.send).not.toHaveBeenCalled();
    });

    test('a new story invalidates the index in every environment and reloads the pages', async () => {
        const { file, watcher, server, moduleGraph } = await setup();
        writeFileSync(file, `${STORIES}export const Secondary = {};\n`);
        watcher.emit('change', file);
        expect(moduleGraph.invalidateModule).toHaveBeenCalledTimes(2);
        expect(server.ws.send).toHaveBeenCalledWith({ type: 'full-reload' });
    });
});

describe('modules of the stories', () => {
    const root = mkdtempSync(join(tmpdir(), 'csf-plugin-'));
    writeFileSync(
        join(root, 'script.stories.ts'),
        "export default { title: 'A </script> tag' };\nexport const Primary = { render: () => '</script>' };\n"
    );
    const plugin = csfPlugin();
    plugin.configResolved({ root });
    const context = { addWatchFile: vi.fn() };

    test('the index escapes the characters that would close a script', async () => {
        const code = await plugin.load.handler.call(context, '\0virtual:csf/index?glob=*.stories.ts');
        expect(code).not.toContain('</script>');
        const json = code.match(/^export const entries = JSON\.parse\((.*)\);$/m)?.[1];
        expect(JSON.parse(new Function(`return ${json}`)())[0].title).toBe('A </script> tag');
    });

    test('the index imports the stories modules by their paths with `/`, on Windows too', async () => {
        const code = await plugin.load.handler.call(context, '\0virtual:csf/index?glob=*.stories.ts');
        expect(code).toContain(
            `"/script.stories.ts": () => import("${normalizePath(join(root, 'script.stories.ts'))}")`
        );
    });

    test('the sources of the stories escape the characters that would close a script', async () => {
        const code = await plugin.load.handler.call(context, '\0virtual:csf/source/script.stories.ts');
        expect(code).not.toContain('</script>');
        const value = code.match(/^export default (.*);$/)?.[1];
        expect(new Function(`return ${value}`)()).toEqual({ Primary: "() => '</script>'" });
    });
});

describe('project annotations', () => {
    test('are empty without the project option', async () => {
        const plugin = csfPlugin();
        expect(plugin.resolveId.handler('virtual:csf/project')).toBe('\0virtual:csf/project');
        expect(await plugin.load.handler.call({}, '\0virtual:csf/project')).toBe('export const project = {};\n');
    });

    test('re-export the default export of the project module', async () => {
        const plugin = csfPlugin({ project: './project.ts' });
        const context = { resolve: async (id) => (id === './project.ts' ? { id: '/root/project.ts' } : null) };
        expect(await plugin.load.handler.call(context, '\0virtual:csf/project')).toBe(
            'export { default as project } from "/root/project.ts";'
        );
        const missing = csfPlugin({ project: './missing.ts' });
        await expect(missing.load.handler.call(context, '\0virtual:csf/project')).rejects.toThrow(
            'Cannot resolve the project annotations: ./missing.ts'
        );
    });
});

describe('index of a glob', () => {
    /** A root with two pages of docs, and a module that imports their index. */
    /** @param {string} specifier */
    function fixture(specifier) {
        const root = mkdtempSync(join(tmpdir(), 'csf-tree-'));
        mkdirSync(join(root, 'src'));
        mkdirSync(join(root, 'site'));
        writeFileSync(
            join(root, 'src/button.stories.js'),
            "export default { title: 'Components/Button' };\nexport const Primary = {};\nexport const Secondary = { name: 'Second' };\n"
        );
        writeFileSync(
            join(root, 'src/button.mdx'),
            "import * as Stories from './button.stories.js';\n\n<Meta of={Stories} />\n\n# Button\n"
        );
        writeFileSync(join(root, 'src/intro.mdx'), '<Meta title="Intro" />\n\n# Intro\n');
        writeFileSync(join(root, 'site/main.js'), `export * from ${specifier};\n`);
        return root;
    }

    const expected = [
        {
            text: 'Components',
            items: [
                {
                    text: 'Button',
                    collapsed: true,
                    items: [
                        { text: 'Docs', link: '/components/components-button--docs' },
                        { text: 'Primary', link: '/components/components-button--primary' },
                        { text: 'Second', link: '/components/components-button--secondary' },
                    ],
                },
            ],
        },
        { text: 'Intro', collapsed: true, items: [{ text: 'Docs', link: '/components/intro--docs' }] },
    ];

    const ids = [
        'components-button--docs',
        'components-button--primary',
        'components-button--secondary',
        'intro--docs',
    ];

    test('is the import of the glob with `?csf`, in dev', async () => {
        const root = fixture("'../src/*.mdx?csf'");
        const server = await createServer({
            root: join(root, 'site'),
            configFile: false,
            logLevel: 'silent',
            plugins: [csfPlugin({ route: '/components/' })],
            server: { middlewareMode: true, ws: false },
        });
        try {
            const index = await server.ssrLoadModule('/main.js');
            expect(index.tree).toEqual(expected);
            expect(index.entries.map((/** @type {{ id: string }} */ entry) => entry.id)).toEqual(ids);
            expect(Object.keys(index.importers)).toEqual(['/../src/button.stories.js']);
            expect(Object.keys(index.sources)).toEqual(['/../src/button.stories.js']);
            expect((await index.loadStory('components-button--secondary'))?.name).toBe('Second');
        } finally {
            await server.close();
            rmSync(root, { recursive: true, force: true });
        }
    });

    test('indexes the stories modules of the glob, and a story once', async () => {
        const root = fixture("'../src/*.{mdx,stories.js}?csf'");
        const server = await createServer({
            root: join(root, 'site'),
            configFile: false,
            logLevel: 'silent',
            plugins: [csfPlugin()],
            server: { middlewareMode: true, ws: false },
        });
        try {
            const index = await server.ssrLoadModule('/main.js');
            expect(index.entries.map((/** @type {{ id: string }} */ entry) => entry.id)).toEqual(ids);
        } finally {
            await server.close();
            rmSync(root, { recursive: true, force: true });
        }
    });

    test('is the import of the glob with `?csf`, in a build', async () => {
        const root = fixture("'../src/*.mdx?csf'");
        try {
            const result = /** @type {import('vite').Rolldown.RolldownOutput[]} */ (
                await build({
                    root: join(root, 'site'),
                    configFile: false,
                    logLevel: 'silent',
                    plugins: [csfPlugin({ route: '/components/' })],
                    build: { write: false, lib: { entry: 'main.js', formats: ['es'] }, minify: false },
                })
            );
            const chunk = [result].flat()[0]?.output.find((item) => item.type === 'chunk');
            const url = `data:text/javascript,${encodeURIComponent(/** @type {any} */ (chunk).code)}`;
            const index = await import(url);
            expect(index.tree).toEqual(expected);
            expect(index.entries.map((/** @type {{ id: string }} */ entry) => entry.id)).toEqual(ids);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
