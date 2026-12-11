import { describe, expect, it, vi } from 'vitest';

vi.mock('vitepress/theme', () => ({ VPButton: {} }));
vi.mock('../lib/theme/state.js', () => ({ readStored: () => [], writeStored: () => {} }));

const { tests, TestsPanel } = await import('../lib/theme/tests.js');

/** @param {Partial<import('@chialab/vite-plugin-csf/tests/protocol').TestsSnapshot>} snapshot */
const snapshotOf = (snapshot) => ({ status: /** @type {const} */ ('idle'), files: {}, modules: {}, ...snapshot });

describe('the tests panel of a story', () => {
    const entry = { importPath: '/src/button.stories.ts', exportName: 'Primary' };

    it('is not shown for a story without tests', () => {
        tests.value = snapshotOf({});
        expect(TestsPanel({ entry })).toBeNull();
    });

    it('is shown for a story with tests, and for the patterns that match no file', () => {
        tests.value = snapshotOf({
            files: { 'src/button.test.ts': { file: 'src/button.test.ts', state: 'idle', tests: [] } },
            modules: {
                '/src/button.stories.ts': { files: ['src/button.test.ts'], unmatched: [], stories: {} },
            },
        });
        expect(TestsPanel({ entry })).not.toBeNull();
        tests.value = snapshotOf({
            modules: { '/src/button.stories.ts': { files: [], unmatched: ['src/missing.test.ts'], stories: {} } },
        });
        expect(TestsPanel({ entry })).not.toBeNull();
    });

    it('is shown with the error of the runner', () => {
        tests.value = snapshotOf({ error: 'Vitest failed to start.' });
        expect(TestsPanel({ entry })).not.toBeNull();
    });
});
