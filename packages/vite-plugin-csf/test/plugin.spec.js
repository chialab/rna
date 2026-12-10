import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizePath } from 'vite';
import { describe, expect, test, vi } from 'vitest';
import csfPlugin from '../lib/plugin.js';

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
    const plugin = csfPlugin({ stories: ['*.stories.ts'] });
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
        const plugin = csfPlugin({ stories: [] });
        expect(plugin.resolveId.handler('virtual:csf/project')).toBe('\0virtual:csf/project');
        expect(await plugin.load.handler.call({}, '\0virtual:csf/project')).toBe('export const project = {};\n');
    });

    test('re-export the default export of the project module', async () => {
        const plugin = csfPlugin({ stories: [], project: './project.ts' });
        const context = { resolve: async (id) => (id === './project.ts' ? { id: '/root/project.ts' } : null) };
        expect(await plugin.load.handler.call(context, '\0virtual:csf/project')).toBe(
            'export { default as project } from "/root/project.ts";'
        );
        const missing = csfPlugin({ stories: [], project: './missing.ts' });
        await expect(missing.load.handler.call(context, '\0virtual:csf/project')).rejects.toThrow(
            'Cannot resolve the project annotations: ./missing.ts'
        );
    });
});
