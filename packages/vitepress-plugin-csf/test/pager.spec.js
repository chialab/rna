import csfPlugin from '@chialab/vite-plugin-csf/vite';
import { describe, expect, it } from 'vitest';
import { resolveOptions } from '../lib/options.js';
import { pagerOf, withPager } from '../lib/pager.js';

/** @param {Partial<import('@chialab/vite-plugin-csf').IndexEntry>} entry */
const entry = (entry) => /** @type {import('@chialab/vite-plugin-csf').IndexEntry} */ ({ tags: [], ...entry });

const entries = [
    entry({ id: 'home--docs', title: 'Home', name: 'Docs', type: 'docs' }),
    entry({ id: 'forms-button--docs', title: 'Forms/Button', name: 'Docs', type: 'docs' }),
    entry({ id: 'forms-button--primary', title: 'Forms/Button', name: 'Primary', type: 'story' }),
    entry({ id: 'forms-field--default', title: 'Forms/Field', name: 'Default', type: 'story' }),
    entry({ id: 'forms-hidden--docs', title: 'Forms/Hidden', name: 'Docs', type: 'docs', tags: ['internal'] }),
];

describe('the footer of the docs pages', () => {
    const options = resolveOptions({
        plugins: [csfPlugin({ root: '/project', order: ['Home', 'Forms'], tags: { internal: { hidden: true } } })],
    });
    const pager = pagerOf(entries, options);

    it('links the previous and the next component, not the stories of the page', () => {
        expect(pager.get('forms-button--docs')).toEqual({
            prev: { text: 'Home', link: '/components/home/' },
            next: { text: 'Field', link: '/components/forms/field/default' },
        });
        expect(pager.get('home--docs')?.prev).toBe(false);
        expect(pager.has('forms-hidden--docs')).toBe(false);
    });

    it('writes the links in the front matter of the page', () => {
        const page = withPager('---\ntitle: Button\n---\n\n# Button\n', pager.get('forms-button--docs'));
        expect(page).toBe(
            '---\ntitle: Button\nprev: {"text":"Home","link":"/components/home/"}\nnext: {"text":"Field","link":"/components/forms/field/default"}\n---\n\n# Button\n'
        );
        expect(withPager('# Home\n', pager.get('home--docs'))).toBe(
            '---\nprev: false\nnext: {"text":"Button","link":"/components/forms/button/"}\n---\n# Home\n'
        );
    });

    it('keeps the links that the page sets', () => {
        const page = withPager('---\nnext: false\n---\n\n# Button\n', pager.get('forms-button--docs'));
        expect(page).toContain('next: false');
        expect(page).not.toContain('forms-field--default');
        expect(page).toContain('prev: {"text":"Home"');
    });
});
