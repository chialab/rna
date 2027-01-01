import { beforeEach, describe, expect, test, vi } from 'vitest';
import guidepupPlugin from '../lib/index.js';

/** The log of Guidepup, and what it adds to it at the next command. */
const guidepup = vi.hoisted(() => ({ log: /** @type {string[]} */ ([]), entry: '', start: vi.fn() }));

vi.mock('@guidepup/guidepup', () => ({
    default: {
        voiceOver: {
            start: guidepup.start,
            press: async () => void guidepup.log.push(guidepup.entry),
            spokenPhraseLog: async () => guidepup.log,
        },
    },
}));

/**
 * The `_guidepupCommand` command of the plugin for VoiceOver.
 * @returns {(context: object, command: string, ...args: string[]) => Promise<string[] | undefined>}
 */
function voiceOverCommand() {
    /** @type {import('vitest/config').UserConfig} */
    const config = {};
    const hook = /** @type {(config: import('vitest/config').UserConfig) => void} */ (
        guidepupPlugin({ screenReader: 'voiceover', quiet: 0 }).config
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
