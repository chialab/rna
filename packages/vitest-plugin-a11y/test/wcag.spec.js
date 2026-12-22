import { Criterion } from '@siteimprove/alfa-wcag';
import { describe, expect, test } from 'vitest';
import { SUCCESS_CRITERIA } from '../lib/wcag.js';

/**
 * The success criteria of WCAG 2.2 in Alfa, with the names of their sections in the specification: the pages of
 * "Understanding WCAG 2.2" have the same names. Alfa does not list its criteria, so every possible number is tried.
 * @returns {Record<string, string | undefined>}
 */
function getCriteria() {
    /** @type {Record<string, string | undefined>} */
    const criteria = {};
    for (let principle = 1; principle <= 9; principle++) {
        for (let guideline = 1; guideline <= 20; guideline++) {
            for (let number = 1; number <= 40; number++) {
                const chapter = `${principle}.${guideline}.${number}`;
                if (Criterion.isChapter(chapter)) {
                    const criterion = Criterion.of(chapter);
                    if ([...criterion.versions].includes('2.2')) {
                        criteria[chapter] = criterion.uri.split('#')[1];
                    }
                }
            }
        }
    }
    return criteria;
}

describe('SUCCESS_CRITERIA', () => {
    test('has the success criteria of WCAG 2.2', () => {
        const criteria = getCriteria();
        expect(Object.keys(criteria)).toHaveLength(86);
        expect(SUCCESS_CRITERIA).toEqual(criteria);
    });
});
