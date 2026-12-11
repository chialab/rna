import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import type { ResolvedConfig, ViteDevServer } from 'vite';
import { describe, expect, test } from 'vitest';
import indexerPlugin from '../src/indexer.ts';

describe('indexerPlugin', () => {
    const root = fileURLToPath(new URL('./fixture', import.meta.url));

    test('builds the docs index once, until a page or a stories module changes', () => {
        const plugin = indexerPlugin([], ['*.mdx']);
        (plugin.configResolved as (config: ResolvedConfig) => void)({ root } as ResolvedConfig);
        const watcher = new EventEmitter();
        (plugin.configureServer as (server: ViteDevServer) => void)({ watcher } as unknown as ViteDevServer);

        const index = plugin.api?.docsIndex();
        expect(index?.map((entry) => entry.id)).toEqual([
            'fixture-button--docs',
            'guide-getting-started--docs',
            'home--docs',
            'guide-internal-notes--docs',
        ]);
        expect(plugin.api?.docsIndex()).toBe(index);
        watcher.emit('change', `${root}/theme.css`);
        expect(plugin.api?.docsIndex()).toBe(index);
        watcher.emit('change', `${root}/home.mdx`);
        expect(plugin.api?.docsIndex()).not.toBe(index);
        expect(plugin.api?.docsIndex()).toEqual(index);
    });
});
