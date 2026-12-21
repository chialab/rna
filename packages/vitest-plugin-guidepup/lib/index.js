/// <reference types="vitest/config" />
/// <reference types="@vitest/browser-playwright" />

/**
 * @typedef {import('vite').Plugin} Plugin
 * @typedef {import('vitest/node').BrowserCommandContext} BrowserCommandContext
 * @typedef {import('./types.js').ScreenReaderName} ScreenReaderName
 * @typedef {import('./types.js').ScreenReaderCommand} ScreenReaderCommand
 * @typedef {import('./types.js').GuidepupContext} GuidepupContext
 */

/**
 * @typedef {Object} PluginOptions
 * @property {ScreenReaderName | 'auto'} [screenReader='virtual'] - The screen reader: the virtual one of Guidepup, which runs in the page, or a real one (`voiceover`, `nvda`, `orca`). `auto` picks the real one of the operating system.
 * @property {number} [quiet=600] - With a real screen reader: how long it must stay silent after a command, in milliseconds, before the test goes on.
 * @property {number} [timeout=8000] - With a real screen reader: the longest wait for silence after a command, in milliseconds.
 * @property {RegExp[]} [ignore] - Phrases to drop from the recordings, besides the default noise of the screen reader.
 */

/**
 * The commands of a real screen reader, as Guidepup exposes them for NVDA, VoiceOver and Orca.
 * @typedef {Object} RealScreenReader
 * @property {(options?: object) => Promise<void>} start
 * @property {() => Promise<void>} stop
 * @property {() => Promise<void>} next
 * @property {() => Promise<void>} previous
 * @property {() => Promise<void>} act
 * @property {(key: string) => Promise<void>} press
 * @property {(text: string) => Promise<void>} type
 * @property {() => Promise<string[]>} spokenPhraseLog
 * @property {() => Promise<void>} clearSpokenPhraseLog
 */

/** The real screen reader of each operating system. */
const PLATFORM_SCREEN_READERS = /** @type {Record<string, ScreenReaderName>} */ ({
    darwin: 'voiceover',
    win32: 'nvda',
    linux: 'orca',
});

/** @type {readonly ScreenReaderCommand[]} */
const COMMANDS = ['next', 'previous', 'act', 'press', 'type'];

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Wait until the screen reader has said nothing new for a while.
 *
 * The real screen readers speak asynchronously: a fixed delay is either too short on a slow machine or a waste of time
 * on a fast one.
 * @param {Pick<RealScreenReader, 'spokenPhraseLog'>} sr The screen reader.
 * @param {{ quiet: number; timeout: number }} options The length of the quiet period and the longest wait.
 */
async function waitForSilence(sr, { quiet, timeout }) {
    const start = Date.now();
    let length = -1;
    let since = start;
    while (Date.now() - start < timeout) {
        const current = (await sr.spokenPhraseLog()).length;
        if (current !== length) {
            length = current;
            since = Date.now();
        } else if (Date.now() - since >= quiet) {
            return;
        }
        await delay(100);
    }
}

/**
 * The message of an error followed by the ones of its causes.
 * @param {unknown} error
 * @returns {string}
 */
function describeError(error) {
    /** @type {string[]} */
    const messages = [];
    for (let current = error; current; current = current instanceof Error ? current.cause : undefined) {
        messages.push(current instanceof Error ? current.message : String(current));
    }
    return messages.join(': ');
}

/**
 * Resolve the screen reader of the options.
 * @param {PluginOptions['screenReader']} screenReader
 * @returns {ScreenReaderName}
 */
function resolveScreenReader(screenReader = 'virtual') {
    if (screenReader !== 'auto') {
        return screenReader;
    }
    const name = PLATFORM_SCREEN_READERS[process.platform];
    if (!name) {
        throw new Error(`No screen reader supported by Guidepup on ${process.platform}.`);
    }
    return name;
}

/**
 * Move a real screen reader into the web content of the page of the tests, with the helpers of `@guidepup/playwright`.
 * @param {Exclude<ScreenReaderName, 'virtual'>} name The screen reader.
 * @param {RealScreenReader} sr The screen reader.
 * @param {BrowserCommandContext} context The context of the command.
 */
async function enterWebContent(name, sr, context) {
    const browser = /** @type {string} */ (context.project.config.browser.name);
    // The helpers type the page with the `@playwright/test` of their peer, the same API as the one of the provider.
    const page = /** @type {any} */ (context.page);
    switch (name) {
        case 'voiceover': {
            const [{ navigateVoiceOverToWebContent }, { applicationIdMap }] = await Promise.all([
                import('@guidepup/playwright/lib/navigateVoiceOverToWebContent.js'),
                import('@guidepup/playwright/lib/applicationIdMap.js'),
            ]);
            await navigateVoiceOverToWebContent({
                voiceOver: /** @type {any} */ (sr),
                page,
                applicationId: /** @type {Record<string, string>} */ (applicationIdMap)[browser],
            });
            break;
        }
        case 'nvda': {
            const [{ navigateNVDAtoWebContent }, { applicationNameMap }] = await Promise.all([
                import('@guidepup/playwright/lib/navigateNVDAtoWebContent.js'),
                import('@guidepup/playwright/lib/applicationNameMap.js'),
            ]);
            await navigateNVDAtoWebContent({
                nvda: /** @type {any} */ (sr),
                page,
                applicationName: /** @type {Record<string, string>} */ (applicationNameMap)[browser],
            });
            break;
        }
        case 'orca': {
            const { navigateOrcaToWebContent } = await import('@guidepup/playwright/lib/navigateOrcaToWebContent.js');
            await navigateOrcaToWebContent({ orca: /** @type {any} */ (sr), page });
            break;
        }
    }
}

/**
 * Creates a Vite plugin that drives a screen reader from the browser tests of Vitest, with
 * `@chialab/vitest-plugin-guidepup/client`.
 *
 * The virtual screen reader runs in the page. A real one is a singleton of the operating system: it is started once,
 * on the first test that uses it, and stopped when Vitest closes; its commands reach it through browser commands, and
 * the tests run one at a time in a headed browser.
 * @param {PluginOptions} [options] - Plugin configuration options
 * @returns {Plugin} Vite plugin
 */
export default function guidepupPlugin({ screenReader, quiet = 600, timeout = 8000, ignore = [] } = {}) {
    const name = resolveScreenReader(screenReader);
    /** @type {Promise<RealScreenReader> | undefined} */
    let started;

    /** @returns {Promise<RealScreenReader>} */
    const realScreenReader = () => {
        started ??= (async () => {
            const { default: guidepup } = await import('@guidepup/guidepup');
            const sr = /** @type {RealScreenReader} */ (
                /** @type {Record<string, unknown>} */ ({
                    voiceover: guidepup.voiceOver,
                    nvda: guidepup.nvda,
                    orca: guidepup.orca,
                })[name]
            );
            try {
                await sr.start({ capture: 'initial' });
            } catch (error) {
                // The browser commands send only the message of an error to the page, not its cause, which is where
                // Guidepup says why the screen reader did not start.
                throw new Error(describeError(error), { cause: error });
            }
            return sr;
        })();
        // A retry of the test tries again to start it.
        started.catch(() => {
            started = undefined;
        });
        return started;
    };

    return {
        name: 'vitest-plugin-guidepup',
        apply: (_config, { mode }) => mode === 'test',
        config(config) {
            config.optimizeDeps ??= {};
            config.optimizeDeps.include ??= [];
            config.optimizeDeps.include.push('@chialab/vitest-plugin-guidepup/client');

            config.test ??= {};
            config.test.provide = {
                ...config.test.provide,
                guidepup: /** @type {GuidepupContext} */ ({
                    screenReader: name,
                    ignore: ignore.map(({ source, flags }) => ({ source, flags })),
                }),
            };

            if (name === 'virtual') {
                return config;
            }

            // The real screen readers do not read headless browsers, and follow one window at a time.
            config.test.fileParallelism = false;
            config.test.browser ??= {};
            config.test.browser.headless = false;
            config.test.browser.commands ??= {};
            config.test.browser.commands._guidepupStart = async (context) => {
                if (context.provider.name !== 'playwright') {
                    throw new Error('The real screen readers need the Playwright provider.');
                }
                const sr = await realScreenReader();
                await enterWebContent(
                    /** @type {Exclude<ScreenReaderName, 'virtual'>} */ (name),
                    sr,
                    /** @type {BrowserCommandContext} */ (context)
                );
                await waitForSilence(sr, { quiet, timeout });
            };
            config.test.browser.commands._guidepupCommand = async (_context, command, ...args) => {
                const sr = await realScreenReader();
                switch (command) {
                    case 'spokenPhraseLog':
                        return sr.spokenPhraseLog();
                    case 'clearSpokenPhraseLog':
                        await sr.clearSpokenPhraseLog();
                        return;
                }
                if (!COMMANDS.includes(/** @type {ScreenReaderCommand} */ (command))) {
                    throw new Error(`Unknown screen reader command "${command}".`);
                }
                await /** @type {(...args: string[]) => Promise<void>} */ (
                    sr[/** @type {ScreenReaderCommand} */ (command)]
                )(...args);
                await waitForSilence(sr, { quiet, timeout });
            };

            return config;
        },
        configureVitest({ project, vitest }) {
            if (name === 'virtual') {
                return;
            }
            const instances = project.config.browser.instances ?? [];
            if (instances.length > 1) {
                // eslint-disable-next-line no-console
                console.warn(
                    `[vitest-plugin-guidepup] ${name} follows one browser at a time: run the project with --browser.`
                );
            }
            vitest.onClose(async () => {
                const sr = await started?.catch(() => undefined);
                await sr?.stop().catch(() => undefined);
            });
        },
    };
}
