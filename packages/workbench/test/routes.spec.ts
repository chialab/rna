import type { IndexEntry } from '@chialab/vite-plugin-csf';
import { describe, expect, test } from 'vitest';
import {
    findEntry,
    idUrl,
    iframeTarget,
    parseJsonObject,
    parseLocation,
    previewUrl,
    routePath,
    routeUrl,
    withQuery,
} from '../src/core/routes.ts';

const entries: IndexEntry[] = [
    {
        id: 'interaction-button--docs',
        type: 'docs',
        title: 'Interaction/Button',
        name: 'Docs',
        importPath: '',
        tags: [],
    },
    {
        id: 'interaction-button--with-icon',
        type: 'story',
        title: 'Interaction/Button',
        name: 'With icon',
        importPath: '',
        tags: [],
    },
];

describe('parseJsonObject', () => {
    test('reads JSON objects, anything else is empty', () => {
        expect(parseJsonObject('{"a":1}')).toEqual({ a: 1 });
        expect(parseJsonObject('label:Hi')).toEqual({});
        expect(parseJsonObject('[1]')).toEqual({});
        expect(parseJsonObject('')).toEqual({});
        expect(parseJsonObject(null)).toEqual({});
    });
});

describe('routes', () => {
    test('the path of an entry: the title, one segment per level, and the name of the story', () => {
        expect(routePath({ type: 'docs', title: 'Interaction/Button', name: 'Docs' })).toBe('interaction/button/');
        expect(routePath({ type: 'story', title: 'Interaction/Button', name: 'With icon' })).toBe(
            'interaction/button/with-icon/'
        );
        expect(routePath({ type: 'docs', title: 'Get started', name: 'Docs' })).toBe('get-started/');
    });

    test('the URL of an entry, from the base URL, with the args', () => {
        const entry = { type: 'story', title: 'A', name: 'B' } as const;
        expect(routeUrl('/_/pr-1/', entry)).toBe('/_/pr-1/a/b/');
        expect(routeUrl('/', entry, { disabled: true })).toBe(`/a/b/?args=${encodeURIComponent('{"disabled":true}')}`);
    });

    test('the URL of an id: its path, or the Storybook URL when the entry is unknown', () => {
        expect(idUrl('/', entries, 'story', 'interaction-button--with-icon')).toBe('/interaction/button/with-icon/');
        expect(idUrl('/', entries, 'docs', 'x--docs')).toBe('/?path=/docs/x--docs');
    });

    test('withQuery leaves out the empty values', () => {
        expect(withQuery('/x', { a: {}, b: '' })).toBe('/x');
        expect(withQuery('/x', { id: 'a/b' })).toBe('/x?id=a/b');
    });
});

describe('parseLocation', () => {
    test('the path of an entry, with args and globals', () => {
        expect(parseLocation('/w/interaction/button/with-icon/', '?args={"disabled":true}', '/w/')).toEqual({
            route: 'interaction/button/with-icon/',
            args: { disabled: true },
            globals: {},
            legacy: false,
        });
        expect(parseLocation('/interaction/button', '', '/').route).toBe('interaction/button/');
    });

    test('the base URL is the home page', () => {
        expect(parseLocation('/w/', '', '/w/')).toEqual({ args: {}, globals: {}, legacy: false });
        expect(parseLocation('/other/', '', '/w/').route).toBeUndefined();
    });

    test('Storybook URLs of the shell and of the iframe', () => {
        expect(parseLocation('/', '?path=/docs/home--docs&globals={"theme":"dark"}', '/')).toEqual({
            id: 'home--docs',
            args: {},
            globals: { theme: 'dark' },
            legacy: true,
        });
        expect(parseLocation('/', '?id=interaction-button--docs&viewMode=docs', '/')).toMatchObject({
            id: 'interaction-button--docs',
            legacy: true,
        });
    });
});

describe('findEntry', () => {
    test('by path, or by the id of a Storybook URL', () => {
        expect(findEntry(entries, parseLocation('/interaction/button/', '', '/'))?.id).toBe('interaction-button--docs');
        expect(findEntry(entries, parseLocation('/', '?path=/story/interaction-button--with-icon', '/'))?.name).toBe(
            'With icon'
        );
        expect(findEntry(entries, parseLocation('/interaction/nope/', '', '/'))).toBeUndefined();
        expect(findEntry(entries, parseLocation('/', '', '/'))).toBeUndefined();
    });
});

describe('iframeTarget', () => {
    test('goes to the preview, with the query', () => {
        expect(iframeTarget('?id=a--b&args=x:1', '/w/')).toBe('/w/workbench/preview/preview.html?id=a--b&args=x:1');
    });

    test('goes to the docs page for the docs', () => {
        expect(iframeTarget('?id=a--docs&viewMode=docs', '/w/')).toBe(
            '/w/workbench/docs/docs.html?id=a--docs&viewMode=docs'
        );
    });
});

describe('previewUrl', () => {
    const globalTypes = [
        {
            id: 'theme',
            label: 'Theme',
            default: 'auto',
            options: [
                { value: 'auto', label: 'System' },
                { value: 'dark', label: 'Dark' },
            ],
        },
        {
            id: 'locale',
            label: 'Locale',
            default: 'en',
            options: [
                { value: 'en', label: 'English' },
                { value: 'it', label: 'Italiano' },
            ],
        },
    ];
    const globalParams = { locale: 'lng' };
    const story = { id: 'a--b', type: 'story' } as const;

    test('the preview of a story, with the args, the changed globals and the global params', () => {
        const globals = { theme: 'auto', locale: 'it' };
        expect(previewUrl('/', story, { args: { label: 'Hi' }, globals, globalTypes, globalParams })).toBe(
            `/workbench/preview/preview.html?id=a--b&args=${encodeURIComponent('{"label":"Hi"}')}&globals=${encodeURIComponent('{"locale":"it"}')}&lng=it`
        );
        expect(
            previewUrl('/', story, { globals: { theme: 'auto', locale: 'en' }, globalTypes, globalParams: {} })
        ).toBe('/workbench/preview/preview.html?id=a--b');
    });

    test('an embedded preview, as the framed canvases of the docs', () => {
        const globals = { theme: 'dark', locale: 'en' };
        expect(previewUrl('/_/', story, { globals, globalTypes, globalParams: {}, embed: true })).toBe(
            `/_/workbench/preview/preview.html?id=a--b&globals=${encodeURIComponent('{"theme":"dark"}')}&embed`
        );
        expect(previewUrl('/', story, { globals, globalTypes, globalParams: {}, embed: true, viewMode: 'docs' })).toBe(
            `/workbench/preview/preview.html?id=a--b&viewMode=docs&globals=${encodeURIComponent('{"theme":"dark"}')}&embed`
        );
    });

    test('the docs page, without args', () => {
        expect(
            previewUrl(
                '/',
                { id: 'a--docs', type: 'docs' },
                {
                    args: { label: 'Hi' },
                    globals: { theme: 'dark', locale: 'en' },
                    globalTypes,
                    globalParams,
                }
            )
        ).toBe(`/workbench/docs/docs.html?id=a--docs&globals=${encodeURIComponent('{"theme":"dark"}')}&lng=en`);
    });
});
