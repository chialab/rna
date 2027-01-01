import { expect, test, vi } from 'vitest';
import guidepupPlugin from '../lib/index.js';

const orca = vi.hoisted(() => ({
    start: vi.fn(),
    next: vi.fn(),
    perform: vi.fn(),
    press: vi.fn(),
    spokenPhraseLog: async () => [],
}));

vi.mock('@guidepup/guidepup', () => ({ default: { orca } }));

test('Orca reads the page with its cursor, without the echo of the keys', async () => {
    /** @type {import('vitest/config').UserConfig} */
    const config = {};
    const hook = /** @type {(config: import('vitest/config').UserConfig) => void} */ (
        guidepupPlugin({ screenReader: 'orca', quiet: 0 }).config
    );
    hook(config);
    const command = /** @type {any} */ (config.test?.browser?.commands?._guidepupCommand);

    await command({}, 'next');
    await command({}, 'previous');
    await command({}, 'press', 'Tab');

    expect(orca.start).toHaveBeenCalledWith({
        capture: true,
        settings: { 'typing-echo/key-echo': false, 'caret-navigation/layout-mode': false },
    });
    expect(orca.next).not.toHaveBeenCalled();
    expect(orca.perform.mock.calls).toEqual([
        [{ service: 'CaretNavigator', command: 'NextLine' }],
        [{ service: 'CaretNavigator', command: 'PreviousLine' }],
    ]);
    expect(orca.press).toHaveBeenCalledWith('Tab');
});
