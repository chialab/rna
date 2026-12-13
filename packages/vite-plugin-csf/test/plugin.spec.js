import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, createServer, normalizePath } from 'vite';
import { describe, expect, test, vi } from 'vitest';
import { definePreview } from '../lib/factories.js';
import csfPlugin, { csfApiOf } from '../lib/plugin.js';

const STORIES = `export default { title: 'Button' };\nexport const Primary = {};\n`;

/** The plugin on a root with one stories module, its index loaded by a fake dev server. */
async function setup() {
    const root = mkdtempSync(join(tmpdir(), 'csf-plugin-'));
    const file = join(root, 'button.stories.ts');
    writeFileSync(file, STORIES);
    const plugin = csfPlugin({ stories: ['*.stories.ts'] });
    plugin.configResolved({ root });
    const watcher = new EventEmitter();
    const moduleGraph = { getModuleById: () => ({}), invalidateModule: vi.fn() };
    const server = {
        watcher,
        environments: { client: { moduleGraph }, ssr: { moduleGraph } },
        ws: { send: vi.fn() },
    };
    plugin.configureServer(server);
    await plugin.load.handler.call({}, '\0virtual:csf/index');
    return { file, watcher, server, moduleGraph, plugin };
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

    test('the api builds the index once, until a stories module changes', async () => {
        const { file, watcher, plugin } = await setup();
        const index = plugin.api.index();
        expect(index.entries.map((entry) => entry.id)).toEqual(['button--primary']);
        expect(plugin.api.index()).toBe(index);
        watcher.emit('change', file.replace('button.stories.ts', 'theme.css'));
        expect(plugin.api.index()).toBe(index);
        watcher.emit('change', file);
        expect(plugin.api.index()).not.toBe(index);
        expect(plugin.api.index()).toEqual(index);
    });
});

describe('modules of the stories', () => {
    const root = mkdtempSync(join(tmpdir(), 'csf-plugin-'));
    writeFileSync(
        join(root, 'script.stories.ts'),
        "export default { title: 'A </script> tag' };\nexport const Primary = { render: () => '</script>' };\n"
    );
    const plugin = csfPlugin({ stories: ['*.stories.ts'], sources: true });
    plugin.configResolved({ root });
    const context = { addWatchFile: vi.fn() };

    test('the index escapes the characters that would close a script', async () => {
        const code = await plugin.load.handler.call(context, '\0virtual:csf/index');
        expect(code).not.toContain('</script>');
        const json = code.match(/^export const entries = JSON\.parse\((.*)\);$/m)?.[1];
        expect(JSON.parse(new Function(`return ${json}`)())[0].title).toBe('A </script> tag');
    });

    test('the index imports the stories modules by their paths with `/`, on Windows too', async () => {
        const code = await plugin.load.handler.call(context, '\0virtual:csf/index');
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

    /**
     * The `project` of the virtual module, for a project module that has the given default export.
     * @param {unknown} value
     */
    async function projectOf(value) {
        const plugin = csfPlugin({ project: './project.ts' });
        const context = { resolve: async (id) => (id === './project.ts' ? { id: '/root/project.ts' } : null) };
        const code = await plugin.load.handler.call(context, '\0virtual:csf/project');
        expect(code).toContain('import value from "/root/project.ts";');
        const body = code.replace(/^import value from .*;\n/, '').replace('export const project =', 'const project =');
        return new Function('value', `${body}\nreturn project;`)(value);
    }

    test('are the default export of the project module', async () => {
        const annotations = { adapter: {} };
        expect(await projectOf(annotations)).toBe(annotations);
        const missing = csfPlugin({ project: './missing.ts' });
        await expect(missing.load.handler.call({ resolve: async () => null }, '\0virtual:csf/project')).rejects.toThrow(
            'Cannot resolve the project annotations: ./missing.ts'
        );
    });

    test('are the annotations of a preview, when the project module exports one', async () => {
        const annotations = { adapter: {}, tags: ['stable'] };
        expect(await projectOf(definePreview(annotations))).toBe(annotations);
    });

    test('are the ones of the preview without the project option', async () => {
        const plugin = csfPlugin({ preview: './preview.ts' });
        const context = { resolve: async (id) => (id === './preview.ts' ? { id: '/root/preview.ts' } : null) };
        const code = await plugin.load.handler.call(context, '\0virtual:csf/project');
        expect(code).toContain('import value from "/root/preview.ts";');
        const project = csfPlugin({ project: './project.ts', preview: './preview.ts' });
        const projectCode = await project.load.handler.call(
            { resolve: async (id) => ({ id: `/root/${id.slice(2)}` }) },
            '\0virtual:csf/project'
        );
        expect(projectCode).toContain('import value from "/root/project.ts";');
    });
});

describe('the specifier of the preview', () => {
    test('resolves to the module of the preview', async () => {
        const plugin = csfPlugin({ preview: '/root/preview.ts', previewId: '#stories/preview' });
        // Before the resolver of Vite, which looks for `#` specifiers in the `imports` of the package.
        expect(plugin.resolveId.order).toBe('pre');
        expect(plugin.resolveId.filter.id.test('#stories/preview')).toBe(true);
        expect(plugin.resolveId.filter.id.test('#stories/preview/other')).toBe(false);
        expect(plugin.resolveId.filter.id.test('virtual:csf/index')).toBe(true);
        const resolve = vi.fn(async (id) => ({ id }));
        expect(await plugin.resolveId.handler.call({ resolve }, '#stories/preview')).toEqual({
            id: '/root/preview.ts',
        });
        expect(resolve).toHaveBeenCalledWith('/root/preview.ts', undefined, { skipSelf: true });
        expect(plugin.resolveId.handler.call({ resolve }, 'virtual:csf/index')).toBe('\0virtual:csf/index');
    });

    test('is not resolved without a preview', () => {
        const plugin = csfPlugin({ previewId: '#stories/preview' });
        expect(plugin.resolveId.filter.id.test('#stories/preview')).toBe(false);
    });
});

describe('the root', () => {
    test('is the base of the globs and of the modules, also when Vite has another root', async () => {
        const root = mkdtempSync(join(tmpdir(), 'csf-root-'));
        mkdirSync(join(root, 'site'));
        writeFileSync(join(root, 'button.stories.ts'), STORIES);
        writeFileSync(join(root, 'preview.ts'), 'export default {};\n');
        const options = { root, stories: ['*.stories.ts'], preview: 'preview.ts', order: ['Button'] };
        const plugin = csfPlugin(options);
        plugin.configResolved({ root: join(root, 'site') });
        expect(plugin.api.root()).toBe(root);
        expect(plugin.api.index().importPaths).toEqual(['/button.stories.ts']);
        expect(plugin.api.project).toBe(normalizePath(join(root, 'preview.ts')));
        expect(plugin.api.options).toBe(options);
    });

    test('is the one of Vite without the option', () => {
        const plugin = csfPlugin({ project: './project.ts' });
        plugin.configResolved({ root: '/site' });
        expect(plugin.api.root()).toBe('/site');
        expect(plugin.api.project).toBe('./project.ts');
    });
});

describe('index', () => {
    /** A root with two pages of docs, and a module that imports the index. */
    function fixture() {
        const root = mkdtempSync(join(tmpdir(), 'csf-index-'));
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
        writeFileSync(join(root, 'site/main.js'), "export * from 'virtual:csf/index';\n");
        return root;
    }

    const ids = [
        'components-button--docs',
        'components-button--primary',
        'components-button--secondary',
        'intro--docs',
    ];

    test('has the entries of the docs and of the stories, a story once, and no modules on the server', async () => {
        const root = fixture();
        const server = await createServer({
            root: join(root, 'site'),
            configFile: false,
            logLevel: 'silent',
            plugins: [csfPlugin({ docs: ['../src/*.mdx'], stories: ['../src/*.stories.js'] })],
            server: { middlewareMode: true, ws: false },
        });
        try {
            const index = await server.ssrLoadModule('/main.js');
            expect(index.entries.map((/** @type {{ id: string }} */ entry) => entry.id)).toEqual(ids);
            expect(index.importers).toEqual({});
            expect(index.sources).toEqual({});
        } finally {
            await server.close();
            rmSync(root, { recursive: true, force: true });
        }
    });

    test('imports the stories modules, the pages with `pages`, and the sources with `sources`, in a build', async () => {
        const root = fixture();
        try {
            /** @param {import('./../lib/plugin.js').CsfOptions} options */
            const code = async (options) => {
                const result = /** @type {import('vite').Rolldown.RolldownOutput[]} */ (
                    await build({
                        root: join(root, 'site'),
                        configFile: false,
                        logLevel: 'silent',
                        plugins: [
                            csfPlugin({ docs: ['../src/*.mdx'], ...options }),
                            // The pages, as a viewer that compiles them would have them.
                            { name: 'mdx', transform: (_, id) => (id.endsWith('.mdx') ? 'export default 1;' : null) },
                        ],
                        build: { write: false, lib: { entry: 'main.js', formats: ['es'] }, minify: false },
                    })
                );
                return /** @type {import('vite').Rolldown.OutputChunk[]} */ (
                    [result].flat()[0]?.output.filter((item) => item.type === 'chunk') ?? []
                );
            };
            const plain = await code({});
            const main = plain.find((chunk) => chunk.isEntry)?.code ?? '';
            const index = await import(`data:text/javascript,${encodeURIComponent(main)}`);
            expect(index.entries.map((/** @type {{ id: string }} */ entry) => entry.id)).toEqual(ids);
            expect(Object.keys(index.importers)).toEqual(['/../src/button.stories.js']);
            expect(index.sources).toEqual({});
            expect(plain).toHaveLength(2);
            const all = await code({ pages: true, sources: true });
            expect(all.map((chunk) => chunk.name).sort()).toEqual([
                'button',
                'button.stories',
                'button.stories',
                'intro',
                'main',
            ]);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});

describe('the api of the plugin of a config', () => {
    test('is found in the plugins of a config, also in nested lists', () => {
        const plugin = csfPlugin({ stories: ['*.stories.js'] });
        expect(csfApiOf([{ name: 'other' }, [[plugin]]])).toBe(plugin.api);
        expect(csfApiOf([plugin])).toBe(plugin.api);
    });

    test('is undefined without the plugin', () => {
        expect(csfApiOf([{ name: 'other' }, null, false, [undefined]])).toBeUndefined();
        expect(csfApiOf(undefined)).toBeUndefined();
    });
});
