/**
 * @import { Decorator } from './types.js'
 */

/**
 * A route of the `fetchMock` parameter: the requests it answers and its response.
 * @typedef {Object} MockRoute
 * @property {(url: URL, options?: RequestInit | Request) => boolean} matcher Whether the route answers the request: it
 * gets the absolute URL of the request and its `init` (or the `Request`, when `fetch` got one).
 * @property {Response | (ResponseInit & { body?: BodyInit })} response The response, or what to build it with.
 * @property {number} [delay] Milliseconds to wait before answering.
 */

/**
 * The `fetchMock` parameter of a story: the routes that answer in place of the network.
 * @typedef {Object} FetchMockParameters
 * @property {MockRoute[]} [mocks]
 */

/**
 * The routes of the mounted stories, by the element they are mounted in (or by their context, when they have no
 * element). The order is the order of the mounts: a story mounted again goes to the end.
 * @type {Map<object, MockRoute[]>}
 */
const mounted = new Map();

/**
 * The response of each route, built once: every request gets a clone, so a body that can be read once (a stream)
 * answers every request.
 * @type {WeakMap<MockRoute, Response>}
 */
const responses = new WeakMap();

/**
 * The `fetch` that was there when the mocks were installed, given back when no story has mocks anymore.
 * @type {typeof fetch}
 */
let originalFetch = globalThis.fetch;

/**
 * @param {MockRoute} route
 * @returns {Response}
 */
function respond(route) {
    let response = responses.get(route);
    if (!response) {
        response =
            route.response instanceof Response ? route.response : new Response(route.response.body, route.response);
        responses.set(route, response);
    }
    return response.clone();
}

/**
 * The `fetch` of the page while some mounted story has routes: the routes of the last mounted story come first.
 * @param {RequestInfo | URL} input
 * @param {RequestInit} [init]
 * @returns {Promise<Response>}
 */
async function mockedFetch(input, init) {
    const request = typeof input === 'object' && !(input instanceof URL) ? input : undefined;
    const url = new URL(
        typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
        globalThis.location?.href
    );
    for (const routes of [...mounted.values()].reverse()) {
        for (const route of routes) {
            if (route.matcher(url, init ?? request)) {
                if (route.delay) {
                    await new Promise((resolve) => setTimeout(resolve, route.delay));
                }
                return respond(route);
            }
        }
    }
    return originalFetch(input, init);
}

/**
 * Remove the routes of a story, and give the original `fetch` back when no story has routes anymore.
 * @param {object} key
 * @param {MockRoute[]} [routes] Remove them only if they are still the ones of the story.
 */
function release(key, routes) {
    if (!routes || mounted.get(key) === routes) {
        mounted.delete(key);
    }
    if (!mounted.size && globalThis.fetch === mockedFetch) {
        globalThis.fetch = originalFetch;
    }
}

/**
 * Mocks `fetch` while a story is mounted, with the routes of its `fetchMock` parameter: the first route whose `matcher`
 * accepts the request answers, after `delay` milliseconds, with a new copy of its response; any other request goes to
 * the original `fetch`. Several stories can be mounted in the same page (a page of docs): the routes of all of them are
 * active, the ones of the last mounted story first. The routes of a story are removed when it is unmounted, and the
 * original `fetch` is back when no mounted story has routes.
 * @type {Decorator}
 */
export const withFetchMock = (storyFn, context) => {
    const key = context.canvasElement ?? context;
    const fetchMock = /** @type {FetchMockParameters | undefined} */ (context.parameters.fetchMock);
    const routes = (fetchMock?.mocks ?? []).slice();
    mounted.delete(key);
    if (routes.length) {
        mounted.set(key, routes);
        if (globalThis.fetch !== mockedFetch) {
            originalFetch = globalThis.fetch;
            globalThis.fetch = mockedFetch;
        }
        context.onCleanup?.(() => release(key, routes));
    } else {
        release(key);
    }
    return storyFn();
};
