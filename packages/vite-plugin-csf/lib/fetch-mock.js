/**
 * @import { Decorator } from './types.js'
 */

/**
 * A route of the `fetchMock` parameter: the requests it answers and its response.
 * @typedef {Object} MockRoute
 * @property {(url: URL, options?: RequestInit) => boolean} matcher Whether the route answers the request.
 * @property {Response | (ResponseInit & { body?: BodyInit })} response The response, or what to build it with.
 * @property {number} [delay] Milliseconds to wait before answering.
 */

/**
 * The `fetchMock` parameter of a story: the routes that answer in place of the network.
 * @typedef {Object} FetchMockParameters
 * @property {MockRoute[]} [mocks]
 */

const nativeFetch = globalThis.fetch;

/**
 * Mocks `fetch` while a story renders, with the routes of its `fetchMock` parameter (the same contract of the Storybook
 * addon): the first route whose `matcher` accepts the request answers, after `delay` milliseconds; any other request
 * goes to the network. A story without routes gets the native `fetch` back.
 * @type {Decorator}
 */
export const withFetchMock = (storyFn, { parameters }) => {
    globalThis.fetch = nativeFetch;
    const fetchMock = /** @type {FetchMockParameters | undefined} */ (parameters.fetchMock);
    const routes = (fetchMock?.mocks ?? []).slice();
    if (routes.length) {
        /**
         * @param {RequestInfo | URL} input
         * @param {RequestInit} [init]
         * @returns {Promise<Response>}
         */
        globalThis.fetch = async (input, init) => {
            const request = typeof input === 'object' && !(input instanceof URL) ? input : undefined;
            const url = new URL(
                typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
                globalThis.location?.href
            );
            for (const route of routes) {
                if (route.matcher(url, init ?? request)) {
                    if (route.delay) {
                        await new Promise((resolve) => setTimeout(resolve, route.delay));
                    }
                    return route.response instanceof Response
                        ? route.response.clone()
                        : new Response(route.response.body, route.response);
                }
            }
            return nativeFetch(input, init);
        };
    }
    return storyFn();
};
