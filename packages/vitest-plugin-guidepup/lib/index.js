/// <reference types="vitest/config" />
/// <reference types="@vitest/browser-playwright" />
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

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
 * @property {string} [voiceOverSpeech] - With VoiceOver: the path of the executable of Guidepup Speech, the silent voice that sends what VoiceOver says. Without it, the plugin asks VoiceOver for its last phrase, which is much slower.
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

/**
 * How each real screen reader starts.
 *
 * The commands of the tests record all that is said until silence. `initial` keeps only the first phrase, which for a
 * dialog that opens is the new state of its button: NVDA starts with it only to enter the page, because when it does it
 * more slowly it reads nothing on Firefox.
 *
 * The hints of VoiceOver ("You are currently on…") come after a while, and hide the announcement of the next command.
 * Orca would say the name of the key too. Its cursor moves by object, as the ones of the others, and not by line.
 * @type {Record<string, object>}
 */
const START_OPTIONS = {
    nvda: { capture: 'initial' },
    voiceover: { capture: true, settings: { SCRShouldOutputVOInstructions: false } },
    orca: { capture: true, settings: { 'typing-echo/key-echo': false, 'caret-navigation/layout-mode': false } },
};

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
 * Remove from what VoiceOver says after a command the phrase of the previous one.
 *
 * Guidepup polls the last phrase of VoiceOver, and joins the ones that it finds with a full stop. When the command says
 * nothing, or says it late, the first one is still the last phrase of the previous command.
 * @param {string} entry The phrases of the command.
 * @param {string} previous The phrases of the previous command.
 * @returns {string}
 */
function dropPreviousPhrase(entry, previous) {
    const phrases = previous.split('. ');
    for (let i = 0; i < phrases.length; i++) {
        const last = phrases.slice(i).join('. ');
        if (last && entry === last) {
            return '';
        }
        if (last && entry.startsWith(`${last}. `)) {
            return entry.slice(last.length + 2);
        }
    }
    return entry;
}

/**
 * VoiceOver with a log of its own, where a command has only what VoiceOver says after it.
 * @param {RealScreenReader} sr VoiceOver, as Guidepup exposes it.
 * @returns {Pick<RealScreenReader, ScreenReaderCommand | 'spokenPhraseLog' | 'clearSpokenPhraseLog'>}
 */
function withOwnLog(sr) {
    /** @type {string[]} */
    let log = [];
    let previous = '';
    /**
     * @param {() => Promise<void>} run
     */
    const command = async (run) => {
        const before = await sr.spokenPhraseLog();
        previous = before.findLast(Boolean) ?? previous;
        const { length } = before;
        await run();
        for (const entry of (await sr.spokenPhraseLog()).slice(length)) {
            log.push(dropPreviousPhrase(entry, previous));
            previous = entry || previous;
        }
    };
    return {
        next: () => command(() => sr.next()),
        previous: () => command(() => sr.previous()),
        act: () => command(() => sr.act()),
        press: (key) => command(() => sr.press(key)),
        type: (text) => command(() => sr.type(text)),
        spokenPhraseLog: async () => log,
        clearSpokenPhraseLog: async () => {
            log = [];
        },
    };
}

/**
 * Orca that reads the page with its cursor.
 *
 * With the `next` of Guidepup it goes to the next sibling of the current object: it does not read what is inside, and
 * does not get to the rest of the page when the current object is nested.
 * @param {RealScreenReader & { perform: (command: { service: string; command: string }) => Promise<void> }} sr Orca, as Guidepup exposes it.
 * @returns {Pick<RealScreenReader, ScreenReaderCommand | 'spokenPhraseLog' | 'clearSpokenPhraseLog'>}
 */
function withCursorReading(sr) {
    return {
        next: () => sr.perform({ service: 'CaretNavigator', command: 'NextLine' }),
        previous: () => sr.perform({ service: 'CaretNavigator', command: 'PreviousLine' }),
        act: () => sr.act(),
        press: (key) => sr.press(key),
        type: (text) => sr.type(text),
        spokenPhraseLog: () => sr.spokenPhraseLog(),
        clearSpokenPhraseLog: () => sr.clearSpokenPhraseLog(),
    };
}

/** The silent voice of Guidepup for VoiceOver, as the preferences of VoiceOver name it. */
const SPEECH_VOICE = {
    SCRCategories_SCRCategorySystemWide_SCRSpeechLanguages_default_SCRSpeechComponentSettings_SCRVoiceIdentifier:
        'dev.guidepup.GuidepupSpeech.GuidepupSpeechExtension.GuidepupSpeechExtension',
};

/**
 * Listen to the silent voice of Guidepup, which sends the text that VoiceOver gives it to speak.
 * @param {string} binary The path of Guidepup Speech.
 * @returns {Promise<{ phrases: string[]; stop: () => void }>} The phrases spoken so far, updated as they come.
 */
async function listenToSpeech(binary) {
    const child = spawn(binary, ['--listen'], { stdio: ['ignore', 'pipe', 'inherit'] });
    /** @type {string[]} */
    const phrases = [];
    await new Promise((resolve, reject) => {
        child.once('error', reject);
        child.once('exit', (code) => reject(new Error(`Guidepup Speech stopped with code ${code}.`)));
        createInterface({ input: child.stdout }).on('line', (line) => {
            const { type, text } = JSON.parse(line);
            if (type === 'ready') {
                resolve(undefined);
            } else if (type === 'speech') {
                phrases.push(text);
            }
        });
    });
    return { phrases, stop: () => void child.kill() };
}

/**
 * VoiceOver with the log of its silent voice: an entry for each command, with all that it says until it is silent.
 * @param {RealScreenReader} sr VoiceOver, as Guidepup exposes it.
 * @param {string[]} phrases The phrases that the voice receives.
 * @param {{ quiet: number; timeout: number }} options
 * @returns {ReturnType<typeof withOwnLog> & { restart: () => void }}
 */
function withSpeechLog(sr, phrases, { quiet, timeout }) {
    /** @type {string[]} */
    let log = [];
    let started = true;
    /**
     * Wait until VoiceOver stays silent.
     * @param {number} first The longest wait for the first phrase, in ms.
     */
    const silence = async (first) => {
        const start = Date.now();
        let length = phrases.length;
        let since = start;
        while (Date.now() - start < timeout) {
            if (phrases.length !== length) {
                length = phrases.length;
                since = Date.now();
            } else if (Date.now() - since >= (length ? quiet : first)) {
                return;
            }
            await delay(20);
        }
    };
    /**
     * @param {() => Promise<void>} run
     */
    const command = async (run) => {
        if (started) {
            // The test moves the focus after the start, and VoiceOver says where it goes.
            started = false;
            await silence(quiet);
        }
        phrases.length = 0;
        await run();
        await silence(Math.max(quiet, FIRST_PHRASE_TIMEOUT));
        // VoiceOver says the same phrases again when it is interrupted, for instance when the page updates.
        log.push([...new Set(phrases)].join('. '));
    };
    return {
        restart: () => {
            started = true;
        },
        next: () => command(() => sr.next()),
        previous: () => command(() => sr.previous()),
        act: () => command(() => sr.act()),
        press: (key) => command(() => sr.press(key)),
        type: (text) => command(() => sr.type(text)),
        spokenPhraseLog: async () => log,
        clearSpokenPhraseLog: async () => {
            log = [];
        },
    };
}

/** How long VoiceOver can take to say the first phrase of a command, in ms. */
const FIRST_PHRASE_TIMEOUT = 3000;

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
 * A browser command that fails with a plain error, with the messages of all its causes.
 *
 * Vitest serializes every property of an error to send it to the page, and never ends with an error that refers to
 * itself, as the ones of `execFileSync`: Node goes out of memory.
 * @template {(...args: any[]) => Promise<any>} T
 * @param {T} run
 * @returns {T}
 */
function withPlainErrors(run) {
    return /** @type {T} */ (
        async (...args) => {
            try {
                return await run(...args);
            } catch (error) {
                throw new Error(describeError(error));
            }
        }
    );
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
 * Check that NVDA reads the page with its cursor, and not only what has the focus.
 *
 * A session of NVDA can start in focus mode on Firefox, and stays so in every test: the arrow keys say nothing, or the
 * value of the focused field.
 * @param {{
 *     press: (key: string, options: object) => Promise<void>;
 *     next: (options: object) => Promise<void>;
 *     perform: (command: object, options: object) => Promise<void>;
 *     lastSpokenPhrase: () => Promise<string>;
 *     keyboardCommands: Record<'refreshBrowseDocument' | 'toggleBetweenBrowseAndFocusMode', object>;
 * }} nvda NVDA, as Guidepup exposes it.
 */
async function enterBrowseMode(nvda) {
    const capture = { capture: 'initial' };
    const { toggleBetweenBrowseAndFocusMode, refreshBrowseDocument } = nvda.keyboardCommands;
    for (const command of [toggleBetweenBrowseAndFocusMode, refreshBrowseDocument, undefined]) {
        await nvda.next(capture);
        const next = await nvda.lastSpokenPhrase();
        await nvda.press('Control+Home', capture);
        const top = await nvda.lastSpokenPhrase();
        if (!command || (next && top && next !== top)) {
            return;
        }
        await nvda.perform(command, capture);
    }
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
            await enterBrowseMode(/** @type {any} */ (sr));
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
export default function guidepupPlugin({
    screenReader,
    quiet = 600,
    timeout = 8000,
    voiceOverSpeech,
    ignore = [],
} = {}) {
    const name = resolveScreenReader(screenReader);
    /** @type {Promise<RealScreenReader> | undefined} */
    let started;
    /** @type {(ReturnType<typeof withOwnLog> & { restart?: () => void }) | undefined} */
    let voiceOver;
    /** @type {Awaited<ReturnType<typeof listenToSpeech>> | undefined} */
    let speech;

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
                if (name === 'voiceover' && voiceOverSpeech) {
                    speech = await listenToSpeech(voiceOverSpeech);
                    await sr.start({
                        capture: false,
                        settings: { SCRShouldOutputVOInstructions: false, ...SPEECH_VOICE },
                    });
                } else {
                    await sr.start(START_OPTIONS[name]);
                }
            } catch (error) {
                speech?.stop();
                throw error;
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
            config.test.browser.commands._guidepupStart = withPlainErrors(async (/** @type {any} */ context) => {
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
                voiceOver?.restart?.();
            });
            config.test.browser.commands._guidepupCommand = withPlainErrors(async (_context, command, ...args) => {
                const real = await realScreenReader();
                if (name === 'voiceover') {
                    voiceOver ??= speech ? withSpeechLog(real, speech.phrases, { quiet, timeout }) : withOwnLog(real);
                }
                const sr = voiceOver ?? (name === 'orca' ? withCursorReading(/** @type {any} */ (real)) : real);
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
                await /** @type {(...args: unknown[]) => Promise<void>} */ (
                    sr[/** @type {ScreenReaderCommand} */ (command)]
                )(...args, ...(name === 'nvda' ? [{ capture: true }] : []));
            });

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
                speech?.stop();
            });
        },
    };
}
