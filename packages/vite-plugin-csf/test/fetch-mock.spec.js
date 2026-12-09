import { afterEach, describe, expect, test, vi } from 'vitest';
import { composeStory } from '../lib/compose.js';
import { withFetchMock } from '../lib/fetch-mock.js';

const network = vi.fn(async () => new Response('network'));
vi.stubGlobal('fetch', network);

/** @type {(() => void)[]} */
let cleanups = [];

/**
 * Render a story with the decorator, as the composition does: the cleanups it registers run when the story unmounts.
 * @param {Record<string, unknown>} parameters
 * @param {object} [canvasElement]
 */
const render = (parameters, canvasElement = {}) =>
    withFetchMock(() => 'story', {
        parameters,
        canvasElement,
        onUnmount: (cleanup) => {
            cleanups.push(cleanup);
        },
    });

const unmountAll = () => {
    for (const cleanup of cleanups.splice(0)) {
        cleanup();
    }
};

describe('withFetchMock', () => {
    afterEach(() => {
        unmountAll();
        cleanups = [];
        network.mockClear();
    });

    test('answers with the first route that matches', async () => {
        expect(
            render({
                fetchMock: {
                    mocks: [
                        { matcher: (url) => url.pathname === '/a', response: { body: 'a', status: 201 } },
                        { matcher: () => true, response: new Response('any') },
                    ],
                },
            })
        ).toBe('story');
        const a = await fetch('http://localhost/a');
        expect(a.status).toBe(201);
        expect(await a.text()).toBe('a');
        expect(await (await fetch('http://localhost/a')).text()).toBe('a');
        expect(await (await fetch('http://localhost/b')).text()).toBe('any');
        expect(await (await fetch('http://localhost/b')).text()).toBe('any');
        expect(network).not.toHaveBeenCalled();
    });

    test('answers every request with a body that can be read once', async () => {
        const stream = () =>
            new ReadableStream({
                start(controller) {
                    controller.enqueue(new TextEncoder().encode('streamed'));
                    controller.close();
                },
            });
        render({
            fetchMock: {
                mocks: [
                    { matcher: (url) => url.pathname === '/init', response: { body: stream() } },
                    { matcher: () => true, response: new Response(stream()) },
                ],
            },
        });
        for (let i = 0; i < 3; i++) {
            expect(await (await fetch('http://localhost/init')).text()).toBe('streamed');
            expect(await (await fetch('http://localhost/response')).text()).toBe('streamed');
        }
    });

    test('sends the other requests to the network', async () => {
        render({ fetchMock: { mocks: [{ matcher: () => false, response: {} }] } });
        expect(await (await fetch('http://localhost/a')).text()).toBe('network');
        expect(network).toHaveBeenCalledOnce();
    });

    test('keeps the routes of every story mounted in the page', async () => {
        render({ fetchMock: { mocks: [{ matcher: (url) => url.pathname === '/a', response: { body: 'a' } }] } });
        render({ fetchMock: { mocks: [{ matcher: (url) => url.pathname === '/b', response: { body: 'b' } }] } });
        render({});
        expect(await (await fetch('http://localhost/a')).text()).toBe('a');
        expect(await (await fetch('http://localhost/b')).text()).toBe('b');
    });

    test('gives the routes of the last mounted story the precedence', async () => {
        render({ fetchMock: { mocks: [{ matcher: () => true, response: { body: 'first' } }] } });
        render({ fetchMock: { mocks: [{ matcher: () => true, response: { body: 'last' } }] } });
        expect(await (await fetch('http://localhost/a')).text()).toBe('last');
    });

    test('replaces the routes of a story mounted again in the same element', async () => {
        const canvasElement = {};
        render({ fetchMock: { mocks: [{ matcher: () => true, response: { body: 'before' } }] } }, canvasElement);
        render({ fetchMock: { mocks: [{ matcher: () => true, response: { body: 'after' } }] } }, canvasElement);
        expect(await (await fetch('http://localhost/a')).text()).toBe('after');
        render({}, canvasElement);
        expect(globalThis.fetch).toBe(network);
    });

    test('gives the original fetch back when the stories with routes are unmounted', async () => {
        render({ fetchMock: { mocks: [{ matcher: () => true, response: {} }] } });
        render({ fetchMock: { mocks: [{ matcher: () => true, response: {} }] } });
        expect(globalThis.fetch).not.toBe(network);
        cleanups.shift()?.();
        expect(globalThis.fetch).not.toBe(network);
        cleanups.shift()?.();
        expect(globalThis.fetch).toBe(network);
    });

    test('removes the routes of a story when the composed story is unmounted', async () => {
        const canvasElement = {};
        const composed = composeStory(
            'S',
            { parameters: { fetchMock: { mocks: [{ matcher: () => true, response: { body: 'mocked' } }] } } },
            { title: 'T' },
            { adapter: { mount: () => {} }, render: () => '', decorators: [withFetchMock] }
        );
        const unmount = await composed.run({ canvasElement });
        expect(await (await fetch('http://localhost/a')).text()).toBe('mocked');
        await unmount();
        expect(globalThis.fetch).toBe(network);
        expect(await (await fetch('http://localhost/a')).text()).toBe('network');
    });
});
