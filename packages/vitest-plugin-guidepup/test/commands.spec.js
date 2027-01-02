import { expect, onTestFinished, test, vi } from 'vitest';
import guidepupPlugin from '../lib/index.js';

const orca = vi.hoisted(() => ({
    start: vi.fn(),
    next: vi.fn(),
    perform: vi.fn(),
    press: vi.fn(),
    spokenPhraseLog: async () => [],
}));

const nvda = vi.hoisted(() => ({ start: vi.fn(), next: vi.fn(), press: vi.fn() }));

vi.mock('@guidepup/guidepup', () => ({ default: { nvda, orca } }));
vi.mock('@guidepup/playwright/lib/navigateNVDAtoWebContent.js', () => ({ navigateNVDAtoWebContent: async () => {} }));

test.for([
    ['silent', ''],
    ['on the value of a field', '1969'],
])('NVDA leaves the focus mode when it starts %s', async ([, stuck]) => {
    let browsing = false;
    let phrase = '';
    const say = (/** @type {string} */ text) => async () => {
        phrase = browsing ? text : stuck;
    };
    const perform = vi.fn(async () => {
        browsing = true;
    });
    Object.assign(nvda, {
        next: say('heading, Title'),
        press: say('button, Before'),
        perform,
        lastSpokenPhrase: async () => phrase,
        spokenPhraseLog: async () => [],
        keyboardCommands: { toggleBetweenBrowseAndFocusMode: 'toggle', refreshBrowseDocument: 'refresh' },
    });
    onTestFinished(() => void Object.assign(nvda, { next: vi.fn(), press: vi.fn() }));
    /** @type {import('vitest/config').UserConfig} */
    const config = {};
    const hook = /** @type {(config: import('vitest/config').UserConfig) => void} */ (
        guidepupPlugin({ screenReader: 'nvda', quiet: 0 }).config
    );
    hook(config);
    const start = /** @type {any} */ (config.test?.browser?.commands?._guidepupStart);
    const context = {
        provider: { name: 'playwright' },
        page: {},
        project: { config: { browser: { name: 'firefox' } } },
    };

    await start(context);
    await start(context);

    expect(perform.mock.calls).toEqual([['toggle', { capture: 'initial' }]]);
});

test('NVDA records the whole announcement of the commands, and not only its first phrase', async () => {
    /** @type {import('vitest/config').UserConfig} */
    const config = {};
    const hook = /** @type {(config: import('vitest/config').UserConfig) => void} */ (
        guidepupPlugin({ screenReader: 'nvda' }).config
    );
    hook(config);
    const command = /** @type {any} */ (config.test?.browser?.commands?._guidepupCommand);

    await command({}, 'next');
    await command({}, 'press', 'Enter');

    expect(nvda.start).toHaveBeenCalledWith({ capture: 'initial' });
    expect(nvda.next).toHaveBeenCalledWith({ capture: true });
    expect(nvda.press).toHaveBeenCalledWith('Enter', { capture: true });
});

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
