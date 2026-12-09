import { afterEach, describe, expect, test, vi } from 'vitest';
import type { StoryContext } from '../src/types.ts';

// The decorator keeps the `fetch` it finds when loaded as the native one: load it after the stub of the network.
const network = vi.fn(async () => new Response('network'));
vi.stubGlobal('fetch', network);
const { withFetchMock } = await import('../src/fetch-mock.ts');

const render = (parameters: Record<string, unknown>) =>
    withFetchMock(() => 'story', { parameters } as unknown as StoryContext);

describe('withFetchMock', () => {
    afterEach(() => {
        render({});
        network.mockClear();
    });

    test('answers with the first route that matches', async () => {
        expect(
            render({
                fetchMock: {
                    mocks: [
                        { matcher: (url: URL) => url.pathname === '/a', response: { body: 'a', status: 201 } },
                        { matcher: () => true, response: new Response('any') },
                    ],
                },
            })
        ).toBe('story');
        const a = await fetch('http://localhost/a');
        expect(a.status).toBe(201);
        expect(await a.text()).toBe('a');
        expect(await (await fetch('http://localhost/b')).text()).toBe('any');
        expect(await (await fetch('http://localhost/b')).text()).toBe('any');
        expect(network).not.toHaveBeenCalled();
    });

    test('sends the other requests to the network', async () => {
        render({ fetchMock: { mocks: [{ matcher: () => false, response: {} }] } });
        expect(await (await fetch('http://localhost/a')).text()).toBe('network');
        expect(network).toHaveBeenCalledOnce();
    });

    test('gives the native fetch back to the stories without routes', () => {
        render({ fetchMock: { mocks: [{ matcher: () => true, response: {} }] } });
        expect(globalThis.fetch).not.toBe(network);
        render({});
        expect(globalThis.fetch).toBe(network);
    });
});
