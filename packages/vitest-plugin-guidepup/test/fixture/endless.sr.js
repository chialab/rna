import { expect, test } from 'vitest';
import { reading } from '../../lib/client.js';

reading('Without an end', (container) => {
    container.textContent = 'Some text';
    /** @type {HTMLElement} */ (container.nextElementSibling).hidden = true;
});

test('The page is removed', () => {
    expect(document.querySelector('button')).toBeNull();
});
