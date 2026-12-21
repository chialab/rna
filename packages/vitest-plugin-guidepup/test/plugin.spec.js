import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { createVitest } from 'vitest/node';
import guidepupPlugin from '../lib/index.js';

const root = fileURLToPath(new URL('./fixture', import.meta.url));

/**
 * Apply the `config` hook of the plugin to an empty config.
 * @param {Parameters<typeof guidepupPlugin>[0]} options
 * @returns {import('vitest/config').UserConfig}
 */
function resolveConfig(options) {
    const plugin = guidepupPlugin(options);
    /** @type {import('vitest/config').UserConfig} */
    const config = {};
    const hook = /** @type {(config: import('vitest/config').UserConfig) => void} */ (plugin.config);
    hook(config);
    return config;
}

describe('guidepupPlugin', () => {
    test('runs the tests on the virtual screen reader and matches their speech snapshots', async () => {
        const vitest = await createVitest('test', {
            root,
            config: join(root, 'vitest.config.js'),
            watch: false,
            update: false,
            reporters: [],
        });
        try {
            await vitest.start();
            const tests = vitest.state
                .getTestModules()
                .flatMap((module) => [...module.children.allTests()])
                .map((test) => ({
                    name: test.fullName,
                    state: test.result().state,
                    errors: test.result().errors?.map((error) => error.message),
                }));
            expect(vitest.state.getUnhandledErrors()).toEqual([]);
            expect(tests).toEqual([
                { name: 'Toggle > Keyboard toggle', state: 'passed', errors: undefined },
                { name: 'Toggle > Reading order', state: 'passed', errors: undefined },
            ]);
        } finally {
            await vitest.close();
        }
    });

    test('passes the screen reader and the ignored phrases to the tests', () => {
        const config = resolveConfig({ ignore: [/^hint/i] });
        expect(config.test?.provide).toEqual({
            guidepup: { screenReader: 'virtual', ignore: [{ source: '^hint', flags: 'i' }] },
        });
        expect(config.test?.browser?.headless).toBeUndefined();
        expect(config.test?.browser?.commands).toBeUndefined();
        expect(config.optimizeDeps?.include).toContain('@chialab/vitest-plugin-guidepup/client');
    });

    test('runs a real screen reader in a headed browser, one file at a time', () => {
        const config = resolveConfig({ screenReader: 'nvda' });
        expect(config.test?.provide?.guidepup).toEqual({ screenReader: 'nvda', ignore: [] });
        expect(config.test?.browser?.headless).toBe(false);
        expect(config.test?.fileParallelism).toBe(false);
        expect(Object.keys(config.test?.browser?.commands ?? {})).toEqual(['_guidepupStart', '_guidepupCommand']);
    });

    test('picks the real screen reader of the operating system with auto', () => {
        const expected = { darwin: 'voiceover', win32: 'nvda', linux: 'orca' }[
            /** @type {'darwin' | 'win32' | 'linux'} */ (process.platform)
        ];
        if (expected) {
            expect(resolveConfig({ screenReader: 'auto' }).test?.provide?.guidepup?.screenReader).toBe(expected);
        } else {
            expect(() => guidepupPlugin({ screenReader: 'auto' })).toThrow(/No screen reader/);
        }
    });
});
