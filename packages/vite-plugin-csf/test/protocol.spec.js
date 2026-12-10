import { describe, expect, it } from 'vitest';
import { isMessage, parseJsonObject, previewUrl, toCloneable, withQuery } from '../lib/protocol.js';

const globalTypes = [
    { id: 'theme', label: 'Theme', default: 'auto', options: [] },
    { id: 'locale', label: 'Locale', default: 'en', options: [] },
];

describe('the protocol of the frame', () => {
    it('writes only the globals that differ from their defaults, and the globals of the URL', () => {
        const url = previewUrl('/__csf/preview.html', 'a--b', {
            args: { label: 'Hi' },
            globals: { theme: 'dark', locale: 'en' },
            globalTypes,
            globalParams: { locale: 'lang' },
            embed: true,
            viewMode: 'docs',
        });
        const params = new URL(url, 'http://localhost').searchParams;
        expect(params.get('id')).toBe('a--b');
        expect(params.get('viewMode')).toBe('docs');
        expect(JSON.parse(params.get('args') ?? '')).toEqual({ label: 'Hi' });
        expect(JSON.parse(params.get('globals') ?? '')).toEqual({ theme: 'dark' });
        expect(params.get('lang')).toBe('en');
        expect(params.has('embed')).toBe(true);
    });

    it('leaves out the empty values of a query', () => {
        expect(withQuery('/page', { args: {}, id: '', story: 'x' })).toBe('/page?story=x');
        expect(withQuery('/page?a=1', { b: '2' })).toBe('/page?a=1&b=2');
    });

    it('reads JSON objects only', () => {
        expect(parseJsonObject('{"a":1}')).toEqual({ a: 1 });
        expect(parseJsonObject('[1]')).toEqual({});
        expect(parseJsonObject('{')).toEqual({});
        expect(parseJsonObject(null)).toEqual({});
    });

    it('keeps what can be posted', () => {
        /** @type {Record<string, unknown>} */
        const value = { n: 1n, fn: () => {}, list: [1], nested: { a: 1 } };
        value.self = value;
        expect(toCloneable(value)).toEqual({ n: '1', list: [1], nested: { a: 1 } });
        const shared = { a: 1 };
        expect(toCloneable({ x: shared, y: shared })).toEqual({ x: { a: 1 }, y: { a: 1 } });
    });

    it('recognizes the messages', () => {
        expect(isMessage({ type: 'csf:run-axe' }, 'csf:run-axe')).toBe(true);
        expect(isMessage(null, 'csf:run-axe')).toBe(false);
    });
});
