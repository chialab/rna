import { describe, expect, it } from 'vitest';
import { entryLink, entryPage, titlePage } from '../lib/links.js';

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
