import { describe, expect, it } from 'vitest';
import { pageTitle } from '../src/core/title.ts';
import { shellPage } from '../src/pages.ts';

describe('pageTitle', () => {
    it('names a story, its category and the project', () => {
        expect(pageTitle({ type: 'story', title: 'Interaction/Button', name: 'With icon' }, 'Catalog')).toBe(
            'With icon | Interaction | Catalog'
        );
    });

    it('names the docs of a component', () => {
        expect(
            pageTitle(
                { type: 'docs', title: 'Interaction/Button', name: 'Docs', related: ['./a.stories.tsx'] },
                'Catalog'
            )
        ).toBe('Button Docs | Interaction | Catalog');
    });

    it('leaves out the category when there is none', () => {
        expect(pageTitle({ type: 'docs', title: 'Get started', name: 'Docs' }, 'Catalog')).toBe(
            'Get started | Catalog'
        );
        expect(pageTitle({ type: 'story', title: 'Button', name: 'Primary' }, 'Catalog')).toBe('Primary | Catalog');
    });

    it('lists nested categories from the innermost', () => {
        expect(pageTitle({ type: 'story', title: 'Forms/Inputs/Text', name: 'Empty' }, 'Catalog')).toBe(
            'Empty | Inputs | Forms | Catalog'
        );
    });
});

describe('shellPage', () => {
    it('sets the title as it is, `$` included', () => {
        expect(shellPage('<head><title>Workbench</title></head>', 'Costs $& $$ | Catalog')).toBe(
            '<head><title>Costs $&#38; $$ | Catalog</title></head>'
        );
    });
});
