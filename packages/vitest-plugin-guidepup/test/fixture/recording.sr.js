import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { reading, recording } from '../../lib/client.js';

/**
 * A page that is rendered later, as with the frameworks that render asynchronously.
 * @param {HTMLElement} container
 */
async function render(container) {
    await Promise.resolve();
    container.innerHTML = '<h2>Crew</h2><label>Name <input type="text"></label><button type="button" aria-pressed="false" onclick="this.ariaPressed = \'true\'">Commander</button>';
}

const status = document.createElement('div');
status.role = 'status';

describe('Live region', () => {
    beforeAll(() => document.body.append(status));
    afterAll(() => status.remove());

    recording(
        'Outside of the page',
        (container) => {
            container.innerHTML = '<button type="button">Save</button>';
            container.firstElementChild.addEventListener('click', () => {
                status.textContent = 'Saved';
            });
        },
        [['Save', 'Tab', 'Enter']]
    );
});

describe('Field', () => {
    recording('Keyboard navigation', render, [
        ['Tab to the field', 'Tab'],
        ['Type a name', 'type:Neil'],
        ['Move to the button and press it', 'Tab', 'Space'],
        ['Go back', 'Shift+Tab'],
    ]);

    reading('Reading order', render);

    test('The page is removed', () => {
        expect(document.querySelector('button')).toBeNull();
    });
});
