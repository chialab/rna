import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import { describe, expect, test, vi } from 'vitest';
import csfPlugin from '../src/plugin.ts';

type Hook = (...args: unknown[]) => unknown;

const STORIES = `export default { title: 'Button' };\nexport const Primary = {};\n`;

/** The plugin on a root with one stories module, its index loaded by a fake dev server. */
async function setup() {
    const root = mkdtempSync(join(tmpdir(), 'csf-plugin-'));
    const file = join(root, 'button.stories.ts');
    writeFileSync(file, STORIES);
    const plugin = csfPlugin({ stories: ['*.stories.ts'] }) as Plugin;
    (plugin.configResolved as Hook)({ root });
    const watcher = new EventEmitter();
    const server = {
        watcher,
        moduleGraph: { getModuleById: () => ({}), invalidateModule: vi.fn() },
        ws: { send: vi.fn() },
    };
    (plugin.configureServer as Hook)(server as unknown as ViteDevServer);
    await (plugin.load as { handler: Hook }).handler.call({}, '\0virtual:csf/index');
    return { file, watcher, server };
}

describe('index in dev', () => {
    test('a change of the code that leaves the stories as they are does not reload the pages', async () => {
        const { file, watcher, server } = await setup();
        writeFileSync(file, `${STORIES}// A comment.\n`);
        watcher.emit('change', file);
        expect(server.ws.send).not.toHaveBeenCalled();
    });

    test('a new story invalidates the index and reloads the pages', async () => {
        const { file, watcher, server } = await setup();
        writeFileSync(file, `${STORIES}export const Secondary = {};\n`);
        watcher.emit('change', file);
        expect(server.moduleGraph.invalidateModule).toHaveBeenCalledOnce();
        expect(server.ws.send).toHaveBeenCalledWith({ type: 'full-reload' });
    });
});
