import {
    emptySnapshot,
    REQUEST_EVENT,
    SNAPSHOT_EVENT,
    type TestsRequest,
    type TestsSnapshot,
} from '@chialab/vite-plugin-csf/tests/protocol';

/**
 * The client of the test runner of the dev server (`tests.ts`), over the websocket of Vite. Not available in a build,
 * which has no server to run the tests, nor in dev without the `tests` option (the server never answers).
 */

let snapshot: TestsSnapshot = emptySnapshot();
let available = false;
const listeners = new Set<() => void>();
const hot = import.meta.hot;

const request = (message: TestsRequest) => hot?.send(REQUEST_EVENT, message);

if (hot) {
    hot.on(SNAPSHOT_EVENT, (next: TestsSnapshot) => {
        snapshot = next;
        available = true;
        for (const listener of listeners) {
            listener();
        }
    });
    request({ type: 'init' });
}

export const tests = {
    /** Whether the dev server runs the tests: it answered the first request. */
    get available(): boolean {
        return available;
    },
    get snapshot(): TestsSnapshot {
        return snapshot;
    },
    /** Call `listener` on every change. Returns the unsubscribe function. */
    subscribe(listener: () => void): () => void {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    /** Run these files, or all the ones of the stories. */
    run: (files?: string[]): void => request({ type: 'run', files }),
    cancel: (): void => request({ type: 'cancel' }),
};
