import { describe, expect, test, vi } from 'vitest';
import guidepupPlugin from '../lib/index.js';

const start = vi.fn();

vi.mock('@guidepup/guidepup', () => ({
    default: { nvda: { start } },
}));

/**
 * The `_guidepupStart` command of the plugin for NVDA.
 * @returns {(context: object) => Promise<void>}
 */
function startCommand() {
    /** @type {import('vitest/config').UserConfig} */
    const config = {};
    const hook = /** @type {(config: import('vitest/config').UserConfig) => void} */ (
        guidepupPlugin({ screenReader: 'nvda' }).config
    );
    hook(config);
    return /** @type {(context: object) => Promise<void>} */ (config.test?.browser?.commands?._guidepupStart);
}

describe('the start of a real screen reader', () => {
    test('fails with the causes in the message, and starts again on the next try', async () => {
        start.mockRejectedValue(new Error('NVDA cannot be started', { cause: new Error('NVDA is not installed') }));
        const command = startCommand();
        const context = { provider: { name: 'playwright' } };

        await expect(command(context)).rejects.toThrow('NVDA cannot be started: NVDA is not installed');
        await expect(command(context)).rejects.toThrow('NVDA cannot be started: NVDA is not installed');
        expect(start).toHaveBeenCalledTimes(2);
    });
});
