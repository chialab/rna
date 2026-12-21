import { afterEach, describe, expect, test } from 'vitest';
import { screenReader } from '../../lib/client.js';

/**
 * Render the markup between two buttons, start the screen reader in it and focus the first button.
 * @param {string} html
 */
async function setup(html) {
    const main = document.createElement('main');
    main.innerHTML = `<button type="button">Before</button>${html}<button type="button">After</button>`;
    document.body.append(main);
    await screenReader.start({ container: main });
    /** @type {HTMLElement} */ (main.firstElementChild).focus();
}

afterEach(async () => {
    await screenReader.stop();
    document.body.innerHTML = '';
});

describe('Toggle', () => {
    test('Keyboard toggle', async () => {
        await setup('<button type="button" aria-pressed="false" onclick="this.ariaPressed = String(this.ariaPressed !== \'true\')">Bold</button>');
        await screenReader.step('Tab to the toggle', () => screenReader.press('Tab'));
        await screenReader.step('Press it', () => screenReader.press('Enter'));
        await screenReader.step('Tab out', () => screenReader.press('Tab'));
        await expect(screenReader).toMatchSpeechSnapshot();
    });

    test('Reading order', async () => {
        await setup('<p>ignored phrase</p><p>Some text</p>');
        // Outside a step: moves without recording.
        await screenReader.next();
        await screenReader.step('Read to the end', async () => {
            for (let i = 0; i < 4; i++) {
                await screenReader.next();
            }
        });
        expect(screenReader.recordings()).toEqual([
            { label: 'Read to the end', phrases: expect.any(Array) },
        ]);
        await expect(screenReader).toMatchSpeechSnapshot();
    });
});
