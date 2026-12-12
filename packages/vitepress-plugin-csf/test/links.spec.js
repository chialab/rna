import { describe, expect, it } from 'vitest';
import { entryLink, entryPage, storybookEntry, titlePage } from '../lib/links.js';

describe('the pages of the entries', () => {
    it('puts the pages of a component in a folder for every section of its title', () => {
        const docs = {
            id: 'interaction-accordion--docs',
            type: /** @type {const} */ ('docs'),
            title: 'Interaction/Accordion',
        };
        const story = {
            id: 'interaction-accordion--default',
            type: /** @type {const} */ ('story'),
            title: 'Interaction/Accordion',
        };
        expect(titlePage(docs)).toBe('interaction/accordion/');
        expect(entryPage(docs)).toBe('interaction/accordion/index');
        expect(entryPage(story)).toBe('interaction/accordion/default');
        expect(entryLink('/docs/', docs)).toBe('/docs/interaction/accordion/');
        expect(entryLink('/docs/', story, '.html')).toBe('/docs/interaction/accordion/default.html');
    });

    it('names the folders as the ids name the titles', () => {
        const entry = {
            id: 'charts-bar-chart--docs',
            type: /** @type {const} */ ('docs'),
            title: 'Charts / Bar chart',
        };
        expect(entryPage(entry)).toBe('charts/bar-chart/index');
    });

    it('takes the title of the id of an entry without a title', () => {
        expect(entryLink('/docs/', { id: 'interaction-accordion--default', type: 'story' })).toBe(
            '/docs/interaction-accordion/default'
        );
    });
});

describe('the links of Storybook', () => {
    it('are the ids of the entries of their path, on any page', () => {
        expect(storybookEntry('?path=/docs/charts-chart--docs')).toBe('charts-chart--docs');
        expect(storybookEntry('/docs/interaction/button/?path=/story/interaction-button--primary')).toBe(
            'interaction-button--primary'
        );
        expect(storybookEntry('https://catalog.example.com/?path=/docs/home--docs&globals=theme:dark')).toBe(
            'home--docs'
        );
    });

    it('are not the other links', () => {
        expect(storybookEntry('/docs/interaction/button/')).toBeUndefined();
        expect(storybookEntry('?path=/settings/about')).toBeUndefined();
        expect(storybookEntry('?lng=it')).toBeUndefined();
    });
});
