import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import guidepupPlugin from '../lib/index.js';

/** The log of Guidepup, and what it adds to it at the next command. */
const guidepup = vi.hoisted(() => ({
    log: /** @type {string[]} */ ([]),
    entry: '',
    start: vi.fn(),
    press: async () => {},
}));

/** The process of Guidepup Speech, and a way to send its events. */
const speech = vi.hoisted(() => ({
    child: /** @type {(EventEmitter & { stdout: PassThrough; kill: () => void }) | undefined} */ (undefined),
    spawn: vi.fn(),
    /** @param {object} event */
    send: (event) => void speech.child?.stdout.write(`${JSON.stringify(event)}\n`),
}));

vi.mock('node:child_process', async (importOriginal) => ({
    .../** @type {object} */ (await importOriginal()),
    spawn: speech.spawn.mockImplementation(() => speech.child),
}));

vi.mock('@guidepup/guidepup', () => ({
    default: {
        voiceOver: {
            start: guidepup.start,
            press: async () => {
                guidepup.log.push(guidepup.entry);
                await guidepup.press();
            },
            spokenPhraseLog: async () => guidepup.log,
        },
    },
}));

/**
 * The `_guidepupCommand` command of the plugin for VoiceOver.
 * @param {import('../lib/index.js').PluginOptions} [options]
 * @returns {(context: object, command: string, ...args: string[]) => Promise<string[] | undefined>}
 */
function voiceOverCommand(options) {
    /** @type {import('vitest/config').UserConfig} */
    const config = {};
    const hook = /** @type {(config: import('vitest/config').UserConfig) => void} */ (
        guidepupPlugin({ screenReader: 'voiceover', quiet: 0, ...options }).config
    );
    hook(config);
    return /** @type {any} */ (config.test?.browser?.commands?._guidepupCommand);
}

describe('the phrases of VoiceOver', () => {
    /** @type {ReturnType<typeof voiceOverCommand>} */
    let command;

    /**
     * Press a key in a step of its own.
     * @param {string} entry What Guidepup adds to its log.
     */
    const press = async (entry) => {
        guidepup.entry = entry;
        await command({}, 'clearSpokenPhraseLog');
        await command({}, 'press', 'Enter');
        return command({}, 'spokenPhraseLog');
    };

    beforeEach(() => {
        guidepup.log = [];
        guidepup.start.mockClear();
        command = voiceOverCommand();
    });

    test('are captured until they do not change, without the hints', async () => {
        await press('Armstrong button');
        expect(guidepup.start).toHaveBeenCalledWith({
            capture: true,
            settings: { SCRShouldOutputVOInstructions: false },
        });
    });

    test('do not have the phrase of the command before', async () => {
        expect(await press('Armstrong collapsed button')).toEqual(['Armstrong collapsed button']);
        expect(await press('Armstrong collapsed button. Armstrong expanded button')).toEqual([
            'Armstrong expanded button',
        ]);
        expect(await press('Armstrong expanded button')).toEqual(['']);
        expect(await press('Collins collapsed button')).toEqual(['Collins collapsed button']);
    });

    test('do not have it when it is spoken before the silence of another command', async () => {
        await press('Armstrong button');
        expect(await press('')).toEqual(['']);
        expect(await press('Armstrong button. Collins button')).toEqual(['Collins button']);
    });

    test('keep a full stop and a phrase that only starts in the same way', async () => {
        await press('Item dropped. Armstrong');
        expect(await press('Armstrong. Press Enter. Done')).toEqual(['Press Enter. Done']);
        expect(await press('Done button')).toEqual(['Done button']);
    });
});

describe('the phrases of the silent voice of VoiceOver', () => {
    /** @type {ReturnType<typeof voiceOverCommand>} */
    let command;

    beforeEach(() => {
        speech.child = Object.assign(new EventEmitter(), { stdout: new PassThrough(), kill: vi.fn() });
        speech.send({ type: 'ready' });
        guidepup.start.mockClear();
        guidepup.press = async () => {};
        command = voiceOverCommand({ voiceOverSpeech: '/GuidepupSpeech', quiet: 100 });
    });

    /**
     * Press a key in a step of its own.
     * @param {string[]} phrases What VoiceOver says, one phrase every 50 ms.
     */
    const press = async (...phrases) => {
        guidepup.press = async () => {
            phrases.forEach((text, i) => {
                setTimeout(() => speech.send({ type: 'speech', text }), 50 * (i + 1));
            });
        };
        await command({}, 'clearSpokenPhraseLog');
        await command({}, 'press', 'Enter');
        return command({}, 'spokenPhraseLog');
    };

    test('come from the voice, which the preferences of VoiceOver select', async () => {
        expect(await press('Armstrong expanded button')).toEqual(['Armstrong expanded button']);
        expect(speech.spawn).toHaveBeenCalledWith('/GuidepupSpeech', ['--listen'], expect.anything());
        expect(guidepup.start).toHaveBeenCalledWith({
            capture: false,
            settings: expect.objectContaining({
                SCRShouldOutputVOInstructions: false,
                SCRCategories_SCRCategorySystemWide_SCRSpeechLanguages_default_SCRSpeechComponentSettings_SCRVoiceIdentifier:
                    'dev.guidepup.GuidepupSpeech.GuidepupSpeechExtension.GuidepupSpeechExtension',
            }),
        });
    });

    test('are one entry for each command, without repetitions', async () => {
        expect(await press('Collins', 'Collins', 'collapsed', 'Collins')).toEqual(['Collins. collapsed. Collins']);
        expect(await press()).toEqual(['']);
        expect(await press('Collins')).toEqual(['Collins']);
    });

    test('do not have what is said before the first command', async () => {
        await command({}, 'clearSpokenPhraseLog');
        setTimeout(() => speech.send({ type: 'speech', text: 'Before button' }), 50);
        expect(await press('Armstrong button')).toEqual(['Armstrong button']);
    });

    test('stop with the message of an error that refers to itself, when VoiceOver does not start', async () => {
        const cause = Object.assign(new Error('ETIMEDOUT'), { error: {} });
        cause.error = cause;
        guidepup.start.mockRejectedValueOnce(new Error('VoiceOver cannot be started', { cause }));
        const error = await command({}, 'press', 'Enter').catch((reason) => reason);
        expect(error.message).toBe('VoiceOver cannot be started: ETIMEDOUT');
        expect(error.cause).toBeUndefined();
        expect(speech.child?.kill).toHaveBeenCalled();
    });
});
