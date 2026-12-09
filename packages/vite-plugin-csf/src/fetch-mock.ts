import type { Decorator } from './types.ts';

export type MockRoute = {
    matcher: (url: URL, options?: RequestInit) => boolean;
    response: Response | (ResponseInit & { body?: BodyInit });
    delay?: number;
};

const nativeFetch = globalThis.fetch;

/** The `fetchMock` parameter of a story: the routes that answer in place of the network. */
export type FetchMockParameters = {
    mocks?: MockRoute[];
};

/**
 * Mocks `fetch` while a story renders, with the routes of its `fetchMock` parameter (the same contract of the Storybook
 * addon): the first route whose `matcher` accepts the request answers, after `delay` milliseconds; any other request
 * goes to the network. A story without routes gets the native `fetch` back.
 */
export const withFetchMock: Decorator = (storyFn, { parameters }) => {
    globalThis.fetch = nativeFetch;
    const routes = ((parameters.fetchMock as FetchMockParameters | undefined)?.mocks ?? []).slice();
    if (routes.length) {
        globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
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
