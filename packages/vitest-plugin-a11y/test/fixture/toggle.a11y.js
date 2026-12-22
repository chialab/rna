import { afterEach, describe, expect } from 'vitest';
import { announcements, clearAnnouncements, click, criterion, find, findAll, focused, press, readPage, type } from '../../lib/client.js';

/**
 * @param {string} html
 */
function render(html) {
    document.body.innerHTML = `<main><button type="button">Before</button>${html}<button type="button">After</button></main>`;
    /** @type {HTMLElement} */ (document.querySelector('button')).focus();
}

const TOGGLE = '<button id="toggle" type="button" aria-pressed="false" onclick="this.ariaPressed = String(this.ariaPressed !== \'true\')">Bold</button>';

afterEach(() => {
    document.body.innerHTML = '';
});

describe('Toggle', () => {
    criterion('The state is announced', { wcag: ['4.1.2', '2.1.1'] }, async () => {
        render(TOGGLE);
        await press('Tab');
        expect(await focused()).toMatchObject({ role: 'button', name: 'Bold', pressed: false, path: ['RootWebArea', 'main'] });
        await press('Space');
        expect(await focused()).toMatchObject({ pressed: true });
        await press('Tab');
        expect(await focused()).toMatchObject({ name: 'After' });
        await press('Shift+Tab');
        expect(await focused()).toMatchObject({ name: 'Bold' });
    });

    criterion('It works with a click', { wcag: [] }, async () => {
        render(TOGGLE);
        const toggle = /** @type {HTMLElement} */ (document.querySelector('#toggle'));
        await click(toggle);
        expect(await find('button', 'Bold')).toMatchObject({ pressed: true });
        expect(toggle.matches(':hover')).toBe(true);
    });

    criterion('The pointer of the previous test does not hover it', { wcag: [] }, async () => {
        render(TOGGLE);
        await press('Tab');
        expect(document.querySelector('#toggle')?.matches(':hover')).toBe(false);
    });

    criterion.fails('It has a `description` | <b>', { wcag: ['1.3.1'], reason: 'there is {none}' }, async () => {
        render(TOGGLE);
        expect(await find('button', 'Bold')).toHaveProperty('description');
    });

    criterion.todo('It works with a touch screen', { wcag: ['2.5.7'], reason: 'it needs a device' });
});

describe('Page', () => {
    criterion('The messages of the live regions are recorded', { wcag: ['4.1.3'] }, async () => {
        render('<p role="status" id="status"></p><p aria-live="polite" id="hidden" hidden></p>');
        await press('Tab');
        const status = /** @type {HTMLElement} */ (document.querySelector('#status'));
        status.textContent = 'First';
        expect(announcements()).toEqual(['First']);
        clearAnnouncements();
        expect(announcements()).toEqual([]);
        status.textContent = 'Second';
        /** @type {HTMLElement} */ (document.querySelector('#hidden')).textContent = 'Hidden';
        // A region that is added with its text is not announced.
        document.body.insertAdjacentHTML('beforeend', '<p role="alert">Added with its text</p>');
        await expect.poll(announcements).toEqual(['Second']);
    });

    criterion('The page is read in order', { wcag: ['1.3.2'] }, async () => {
        render('<h2>Title</h2><input aria-label="Name" required aria-activedescendant="option" role="combobox" aria-expanded="true" aria-controls="list"><ul role="listbox" id="list" aria-label="Names"><li role="option" id="option">Neil</li></ul>');
        await press('Tab');
        await type('a{b[c');
        expect(await focused()).toMatchObject({
            role: 'combobox', name: 'Name', value: 'a{b[c', required: true, expanded: true, active: { role: 'option', name: 'Neil' },
        });
        expect((await findAll('button')).map(({ name }) => name)).toEqual(['Before', 'After']);
        const roles = (await readPage()).map(({ role }) => role);
        expect(roles.indexOf('heading')).toBeLessThan(roles.indexOf('combobox'));
    });
});
