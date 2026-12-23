import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createBrowserStackProvider } from '../lib/index.js';

const { tunnel, sessions, remote } = vi.hoisted(() => {
    const tunnel = { start: vi.fn(), stop: vi.fn() };
    const sessions = [];
    const remote = vi.fn(async () => {
        const session = {
            sessionId: `session-${sessions.length}`,
            getWindowHandle: vi.fn(async () => 'window'),
            navigateTo: vi.fn(async () => {}),
            getTitle: vi.fn(async () => 'Vitest Browser Runner'),
            setWindowSize: vi.fn(async () => {}),
            execute: vi.fn(async () => {}),
            deleteSession: vi.fn(async () => {}),
        };
        sessions.push(session);
        return session;
    });

    return { tunnel, sessions, remote };
});

vi.mock('browserstack-local', () => ({
    Local: class {
        start(options, callback) {
            tunnel.start(options);
            callback(tunnel.error);
        }

        stop(callback) {
            tunnel.stop();
            callback();
        }
    },
}));

vi.mock('webdriverio', () => ({ remote }));

const URL = 'http://localhost:5176/__vitest_test__/';

/**
 * A Vitest instance with what the provider uses of it.
 */
const createVitest = () => {
    const listeners = [];

    return {
        config: { teardownTimeout: 0 },
        state: { _data: {}, getTestModules: () => [] },
        onClose: (listener) => listeners.push(listener),
        close: () => Promise.all(listeners.map((listener) => listener())),
    };
};

const createProject = (vitest, name) => ({
    name,
    vitest,
    config: { name, browser: { name } },
    browser: { registerCommand: () => {} },
});

describe('vitest-provider-browserstack', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessions.length = 0;
        tunnel.error = undefined;
    });

    test('should keep the tunnel open until vitest is closed', async () => {
        const vitest = createVitest();
        const browserstack = createBrowserStackProvider();
        const createProvider = (name) =>
            browserstack({ capabilities: { browserName: name } }).providerFactory(createProject(vitest, name));

        // Vitest 5 closes the provider of an instance before it opens the page of the next one
        for (const name of ['Chrome', 'Firefox']) {
            const provider = createProvider(name);
            await provider.openPage('session', URL);
            await provider.close();
            expect(sessions.at(-1).deleteSession).toHaveBeenCalled();
            expect(tunnel.stop).not.toHaveBeenCalled();
        }

        expect(sessions).toHaveLength(2);
        expect(tunnel.start).toHaveBeenCalledOnce();
        await vitest.close();
        expect(tunnel.stop).toHaveBeenCalledOnce();
    });

    test('should set the viewport of the open page', async () => {
        const provider = createBrowserStackProvider()().providerFactory(createProject(createVitest(), 'Chrome'));
        await provider.openPage('session', URL);
        await provider.setViewport({ width: 414, height: 896 });
        expect(sessions[0].setWindowSize).toHaveBeenCalledWith(414, 896);
    });

    test('should close vitest when the tunnel failed to open', async () => {
        tunnel.error = new Error('Tunnel error');
        const vitest = createVitest();
        const provider = createBrowserStackProvider()().providerFactory(createProject(vitest, 'Chrome'));
        await expect(provider.openPage('session', URL)).rejects.toThrow('Tunnel error');
        await provider.close();
        await vitest.close();
        expect(tunnel.stop).not.toHaveBeenCalled();
    });
});
