import { describe, expect, it, vi } from 'vitest';

vi.mock('virtual:vitepress-plugin-csf/config', () => ({
    order: [],
    route: '/components/',
    tags: { beta: { label: 'Beta', type: 'warning' } },
}));

import { buildInitialSidebar, buildSidebar } from '../lib/theme/sidebar.js';

/** @param {Partial<import('@chialab/vite-plugin-csf').IndexEntry>} entry */
const entry = (entry) => /** @type {import('@chialab/vite-plugin-csf').IndexEntry} */ ({ tags: [], ...entry });

const entries = [
    entry({ id: 'forms-button--docs', title: 'Forms/Button', name: 'Docs', type: 'docs', tags: ['beta'] }),
    entry({ id: 'forms-button--primary', title: 'Forms/Button', name: 'Primary', type: 'story' }),
    entry({ id: 'forms-button-group--docs', title: 'Forms/Button group', name: 'Docs', type: 'docs' }),
    entry({ id: 'forms-button-group--default', title: 'Forms/Button group', name: 'Default', type: 'story' }),
];

describe('the sidebar of the site', () => {
    const sidebar = /** @type {Record<string, import('vitepress').DefaultTheme.SidebarItem[]>} */ (
        buildSidebar(entries)
    );

    it('opens the component of the page only', () => {
        const [forms] = sidebar['/components/forms-button--'] ?? [];
        expect(forms?.items?.[0]).toEqual({
            text: 'Button <span class="VPBadge warning">Beta</span>',
            collapsed: false,
            items: [
                { text: 'Docs', link: '/components/forms-button--docs' },
                { text: 'Primary', link: '/components/forms-button--primary' },
            ],
        });
        expect(forms?.items?.[1]).toEqual({ text: 'Button group', link: '/components/forms-button-group--docs' });
    });

    it('links every component to its first entry in the other pages', () => {
        for (const path of ['/components/', '/']) {
            expect(sidebar[path]?.[0]?.items?.every((item) => item.link && !item.items)).toBe(true);
        }
    });

    it('lists the paths of the components before the ones that contain them', () => {
        const paths = Object.keys(sidebar);
        expect(paths.indexOf('/components/forms-button--')).toBeLessThan(paths.indexOf('/components/'));
        expect(paths.at(-1)).toBe('/');
    });
});

describe('the sidebar the pages are rendered with', () => {
    const sidebar = /** @type {Record<string, import('vitepress').DefaultTheme.SidebarItem[]>} */ (
        buildInitialSidebar(entries)
    );

    it('has the component of the page only, open', () => {
        expect(sidebar['/components/forms-button-group--']).toEqual([
            {
                text: 'Forms',
                items: [
                    {
                        text: 'Button group',
                        collapsed: false,
                        items: [
                            { text: 'Docs', link: '/components/forms-button-group--docs' },
                            { text: 'Default', link: '/components/forms-button-group--default' },
                        ],
                    },
                ],
            },
        ]);
    });

    it('has the sections alone in the other pages', () => {
        expect(sidebar['/']).toEqual([{ text: 'Forms', link: '/components/forms-button--docs' }]);
    });
});
