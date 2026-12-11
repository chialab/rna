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
                { text: 'Primary', link: '/components/story#forms-button--primary' },
            ],
        });
        expect(forms?.items?.[1]).toEqual({ text: 'Button group', link: '/components/forms-button-group--docs' });
    });

    it('opens the component of the story in the page of the stories', () => {
        const withStory = /** @type {Record<string, import('vitepress').DefaultTheme.SidebarItem[]>} */ (
            buildSidebar(entries, 'forms-button-group--default')
        );
        const [forms] = withStory['/components/story'] ?? [];
        expect(forms?.items?.[0]).toEqual({
            text: 'Button <span class="VPBadge warning">Beta</span>',
            link: '/components/forms-button--docs',
        });
        expect(forms?.items?.[1]?.items?.[1]).toEqual({
            text: 'Default',
            link: '/components/story#forms-button-group--default',
        });
        expect(sidebar['/components/story']).toEqual(sidebar['/components/']);
    });

    it('links every component to its first entry in the other pages', () => {
        for (const path of ['/components/', '/']) {
            expect(sidebar[path]?.[0]?.items?.every((item) => item.link && !item.items)).toBe(true);
        }
    });

    it('shows a page alone in its section as the page, not as a section with the same name', () => {
        const home = entry({ id: 'home--docs', title: 'Home', name: 'Docs', type: 'docs' });
        const guide = entry({ id: 'guide--docs', title: 'Guide', name: 'Docs', type: 'docs' });
        const guideStory = entry({ id: 'guide--example', title: 'Guide', name: 'Example', type: 'story' });
        const items = /** @type {Record<string, import('vitepress').DefaultTheme.SidebarItem[]>} */ (
            buildSidebar([home, guide, guideStory, ...entries])
        );
        expect(items['/']?.[0]?.text).toBe('Forms');
        expect(items['/']?.slice(1)).toEqual([
            { text: 'Guide', link: '/components/guide--docs' },
            { text: 'Home', link: '/components/home--docs' },
        ]);
        expect(items['/components/guide--']?.[1]).toEqual({
            text: 'Guide',
            collapsed: false,
            items: [
                { text: 'Docs', link: '/components/guide--docs' },
                { text: 'Example', link: '/components/story#guide--example' },
            ],
        });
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
                            { text: 'Default', link: '/components/story#forms-button-group--default' },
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
