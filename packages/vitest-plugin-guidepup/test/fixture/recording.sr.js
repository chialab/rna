import { describe, expect, test } from 'vitest';
import { reading, recording } from '../../lib/client.js';

/**
 * A page that is rendered later, as with the frameworks that render asynchronously.
 * @param {HTMLElement} container
 */
async function render(container) {
    await Promise.resolve();
    container.innerHTML = '<h2>Crew</h2><label>Name <input type="text"></label><button type="button" aria-pressed="false" onclick="this.ariaPressed = \'true\'">Commander</button>';
}

describe('Field', () => {
    recording('Keyboard navigation', render, [
        ['Tab to the field', 'Tab'],
        ['Type a name', 'type:Neil'],
        ['Move to the button and press it', 'Tab', 'Space'],
        ['Go back', 'Shift+Tab'],
    ]);

    reading('Reading order', render);

    test('The page is removed', () => {
        expect(document.querySelector('main')).toBeNull();
    });
});
