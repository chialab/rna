import type { IndexEntry } from '@chialab/vite-plugin-csf';
import { describe, expect, test, vi } from 'vitest';
import { buildToc, home, sidebarEntries } from '../src/shell/toc.ts';

vi.mock('virtual:workbench/config', () => ({
    order: ['Interaction', 'Forms', 'Charts'],
    tags: { deprecated: { hidden: true }, stable: { label: 'Stable' } },
}));

const entry = (title: string, name: string, tags: string[] = ['stable']): IndexEntry => ({
    id: `${title}-${name}`,
    type: 'story',
    title,
    name,
    importPath: '/x.stories.tsx',
    tags,
});

const entries = [
    entry('Charts/Line', 'Line'),
    entry('Forms/Input', 'Input'),
    entry('Interaction/Button', 'Button'),
    entry('Interaction/Button', 'With icon'),
    entry('Interaction/Old', 'Old', ['deprecated']),
    entry('Zeta/Thing', 'Thing'),
    entry('Alpha/Thing', 'Thing'),
];

describe('buildToc', () => {
    test('orders known sections first, the others alphabetically, and hides deprecated entries', () => {
        const toc = buildToc(entries);
        expect(toc.map((section) => section.label)).toEqual(['Interaction', 'Forms', 'Charts', 'Alpha', 'Zeta']);
        expect(toc[0]?.components.map((component) => component.label)).toEqual(['Button']);
        expect(toc[0]?.components[0]?.entries).toHaveLength(2);
        expect(toc[0]?.components[0]?.tags).toEqual(['stable']);
    });

    test('filters by every search token, on title and story name', () => {
        expect(buildToc(entries, 'button icon')[0]?.components[0]?.entries.map((story) => story.name)).toEqual([
            'With icon',
        ]);
        expect(buildToc(entries, 'nothing')).toEqual([]);
    });

    test('lists the entries in the order of the sidebar, for the previous and next shortcuts', () => {
        expect(sidebarEntries(entries).map((item) => item.id)).toEqual([
            'Interaction/Button-Button',
            'Interaction/Button-With icon',
            'Forms/Input-Input',
            'Charts/Line-Line',
            'Alpha/Thing-Thing',
            'Zeta/Thing-Thing',
        ]);
        expect(home(entries)?.id).toBe('Interaction/Button-Button');
    });
});
