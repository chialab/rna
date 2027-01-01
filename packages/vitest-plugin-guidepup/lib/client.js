/// <reference lib="dom" />
import { expect, inject, test } from 'vitest';
import { commands, server } from 'vitest/browser';

/**
 * @typedef {import('./types.js').Recording} Recording
 * @typedef {import('./types.js').RecordingStep} RecordingStep
 * @typedef {import('./types.js').RenderPage} RenderPage
 * @typedef {import('./types.js').ScreenReaderName} ScreenReaderName
 */

/**
 * Phrases that a screen reader speaks for reasons unrelated to the page (hints, mode changes, window focus). They
 * change between runs and machines, so they are dropped from the recordings.
 * @type {Record<ScreenReaderName, RegExp[]>}
 */
const NOISE = {
    virtual: [],
    nvda: [/^clipboard /i, /^document$/i],
    voiceover: [/^you are currently on /i, /^to (?:select|click|interact|begin|exit)/i],
    orca: [/^browse mode$/i, /^focus mode$/i],
};

const context = inject('guidepup');
if (!context) {
    throw new Error('@chialab/vitest-plugin-guidepup/client needs the plugin of @chialab/vitest-plugin-guidepup.');
}
const noise = [...NOISE[context.screenReader], ...context.ignore.map(({ source, flags }) => new RegExp(source, flags))];

/**
 * Wait for the page to update after a command: two animation frames, so that the renders and the positioning that the
 * command triggers are done.
 */
async function settleFrames() {
    for (let i = 0; i < 2; i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
    }
}

/**
 * Normalize the phrases of the screen reader: collapse the whitespace, drop the empty phrases and the noise. Orca joins
 * the phrases of a command with a full stop, and says a change of mode together with the announcement.
 * @param {string[]} phrases
 * @returns {string[]}
 */
function normalizePhrases(phrases) {
    return phrases
        .map((phrase) => phrase.replace(/\s+/g, ' ').trim())
        .map((phrase) =>
            context?.screenReader === 'orca'
                ? phrase
                      .split('. ')
                      .filter((part) => !noise.some((pattern) => pattern.test(part)))
                      .join('. ')
                : phrase
        )
        .filter((phrase) => phrase && !noise.some((pattern) => pattern.test(phrase)));
}

/**
 * The commands of the virtual screen reader, or of the real one through the browser commands of the plugin.
 * @typedef {Object} Driver
 * @property {() => Promise<void>} next
 * @property {() => Promise<void>} previous
 * @property {() => Promise<void>} act
 * @property {(key: string) => Promise<void>} press
 * @property {(text: string) => Promise<void>} type
 * @property {() => Promise<string[]>} spokenPhraseLog
 * @property {() => Promise<void>} clearSpokenPhraseLog
 * @property {() => Promise<void>} stop
 */

/**
 * Start the virtual screen reader of Guidepup on a container.
 * @param {Element} container
 * @returns {Promise<Driver>}
 */
async function startVirtual(container) {
    const { virtual } = await import('@guidepup/virtual-screen-reader');
    await settleFrames();
    await virtual.start({ container });

    /**
     * @template {unknown[]} A
     * @param {(...args: A) => Promise<void>} run
     * @returns {(...args: A) => Promise<void>}
     */
    const command =
        (run) =>
        async (...args) => {
            await run(...args);
            await settleFrames();
        };

    return {
        next: command(() => virtual.next()),
        previous: command(() => virtual.previous()),
        act: command(() => virtual.act()),
        press: command((key) => virtual.press(key)),
        type: command((text) => virtual.type(text)),
        spokenPhraseLog: () => virtual.spokenPhraseLog(),
        clearSpokenPhraseLog: () => virtual.clearSpokenPhraseLog(),
        stop: () => virtual.stop(),
    };
}

/**
 * Move the real screen reader into the page.
 * @returns {Promise<Driver>}
 */
async function startReal() {
    await settleFrames();
    await commands._guidepupStart();

    return {
        next: async () => void (await commands._guidepupCommand('next')),
        previous: async () => void (await commands._guidepupCommand('previous')),
        act: async () => void (await commands._guidepupCommand('act')),
        press: async (key) => void (await commands._guidepupCommand('press', key)),
        type: async (text) => void (await commands._guidepupCommand('type', text)),
        spokenPhraseLog: async () => (await commands._guidepupCommand('spokenPhraseLog')) ?? [],
        clearSpokenPhraseLog: async () => void (await commands._guidepupCommand('clearSpokenPhraseLog')),
        // The real screen reader stays on for the next tests: the plugin stops it when Vitest closes.
        stop: async () => {},
    };
}

/** @type {Driver | null} */
let driver = null;
/** @type {Recording[]} */
let recordings = [];

/** @returns {Driver} */
function current() {
    if (!driver) {
        throw new Error('The screen reader is not started: call screenReader.start() first.');
    }
    return driver;
}

/**
 * The slug of a name, for the file name of a snapshot.
 * @param {string} name
 * @returns {string}
 */
const slug = (name) =>
    name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

/**
 * The screen reader of the project, as the plugin of `@chialab/vitest-plugin-guidepup` configures it.
 *
 * Tests drive it as a user would (`next`, `previous`, `act`, `press`, `type`) and do not touch the DOM, so the same
 * test runs on the virtual screen reader and on the real ones. Keys use the `KeyboardEvent.key` names, joined by `+`
 * for combinations (`Shift+Tab`).
 */
export const screenReader = {
    /**
     * The name of the screen reader, used in the names of the snapshots: `virtual`, or a real screen reader followed by
     * the browser (`voiceover-webkit`), since the real ones say different things in different browsers.
     */
    get name() {
        return context.screenReader === 'virtual' ? 'virtual' : `${context.screenReader}-${server.browser}`;
    },

    /**
     * Start the screen reader and forget the recordings of the previous test.
     * @param {{ container?: Element }} [options] The element where the virtual screen reader starts. The real ones
     * start in the web content of the page.
     */
    async start({ container = document.body } = {}) {
        await screenReader.stop();
        recordings = [];
        driver = context.screenReader === 'virtual' ? await startVirtual(container) : await startReal();
    },

    /** Stop the screen reader. */
    async stop() {
        const running = driver;
        driver = null;
        await running?.stop();
    },

    /** Move the screen reader cursor to the next item. */
    next: () => current().next(),

    /** Move the screen reader cursor to the previous item. */
    previous: () => current().previous(),

    /** Perform the default action of the item under the cursor (a click). */
    act: () => current().act(),

    /**
     * Press a key, or a combination joined by `+`.
     * @param {string} key
     */
    press: (key) => current().press(key),

    /**
     * Type text in the focused field.
     * @param {string} text
     */
    type: (text) => current().type(text),

    /**
     * The phrases spoken since the last clear, normalized and without the noise of the screen reader.
     * @returns {Promise<string[]>}
     */
    spokenPhraseLog: async () => normalizePhrases(await current().spokenPhraseLog()),

    /** Forget the phrases spoken so far. */
    clearSpokenPhraseLog: () => current().clearSpokenPhraseLog(),

    /**
     * Run some commands and record what the screen reader says meanwhile, under a heading of the snapshot. Commands
     * outside a step move the screen reader without recording anything.
     * @param {string} label What the step does, as a user would describe it.
     * @param {() => Promise<void>} action The commands of the step.
     */
    async step(label, action) {
        await screenReader.clearSpokenPhraseLog();
        await action();
        recordings.push({ label, phrases: await screenReader.spokenPhraseLog() });
    },

    /**
     * The recordings of the steps since the start.
     * @returns {Recording[]}
     */
    recordings: () => recordings.map(({ label, phrases }) => ({ label, phrases: [...phrases] })),

    /**
     * The text of the snapshot of the recordings.
     * @param {string} title The title of the snapshot.
     * @returns {string}
     */
    speech(title) {
        const lines = [`# ${title} (${screenReader.name})`];
        for (const { label, phrases } of recordings) {
            lines.push('', `## ${label}`, ...(phrases.length ? phrases.map((phrase) => `- ${phrase}`) : ['(silence)']));
        }
        return `${lines.join('\n')}\n`;
    },
};

expect.extend({
    /**
     * @param {unknown} received
     */
    async toMatchSpeechSnapshot(received) {
        if (received !== screenReader) {
            throw new TypeError('toMatchSpeechSnapshot() expects the screenReader of @chialab/vitest-plugin-guidepup.');
        }
        const { currentTestName, testPath } = this;
        if (!currentTestName || !testPath) {
            throw new Error('toMatchSpeechSnapshot() must be called in a test.');
        }
        const names = currentTestName.split(' > ');
        const file = testPath.split(/[\\/]/).pop();
        await expect(screenReader.speech(names.join(' › '))).toMatchFileSnapshot(
            `./__speech__/${file}/${slug(names[names.length - 1] ?? currentTestName)}.${screenReader.name}.txt`
        );
        return { pass: true, message: () => '' };
    },
});

/** The text to type in a step of a recording, instead of a key. */
const TEXT_PREFIX = 'type:';

/** The most items that a reading goes through, in case the screen reader never gets to the end. */
const MAX_ITEMS = 100;

/** The "Before" button, as the real screen readers say it. */
const BEFORE_BUTTON = /^(?:before\W+button|button\W+before)$/i;

/**
 * How many items in a row can say nothing new, before a reading gives up: the screen reader is at the end, or goes around
 * the same items.
 */
const MAX_STUCK_ITEMS = 10;

/**
 * Define the test of a recording. The page is rendered between two buttons and the focus is on the first one: they are
 * where a recording starts and where a reading ends, whatever the page and the screen reader are.
 * @param {string} title
 * @param {RenderPage} render
 * @param {() => Promise<void>} record
 */
function testRecording(title, render, record) {
    test(title, async () => {
        const page = document.createElement('div');
        page.innerHTML = '<button type="button">Before</button><div></div><button type="button">After</button>';
        const [before, container] = /** @type {HTMLCollectionOf<HTMLElement>} */ (page.children);
        document.body.prepend(page);
        try {
            await render(container);
            await settleFrames();
            before.focus();
            // On the whole body: the live regions of a library are often outside the page.
            await screenReader.start();
            // The start of a screen reader can move the focus.
            before.focus();
            await record();
            await expect(screenReader).toMatchSpeechSnapshot();
        } finally {
            await screenReader.stop();
            page.remove();
        }
    });
}

/**
 * Define a test that records what the screen reader says while a user goes through a page with the keyboard, and
 * compares it with its snapshot. The page is between a "Before" and an "After" button, with the focus on the first one.
 * @param {string} title The title of the test and of the snapshot.
 * @param {RenderPage} render Render the page in the container. The container is removed at the end of the test.
 * @param {RecordingStep[]} steps What the user does: a label, then the keys to press, or `type:text` to type a text.
 */
export function recording(title, render, steps) {
    testRecording(title, render, async () => {
        for (const [label, ...keys] of steps) {
            await screenReader.step(label, async () => {
                for (const key of keys) {
                    if (key.startsWith(TEXT_PREFIX)) {
                        await screenReader.type(key.slice(TEXT_PREFIX.length));
                    } else {
                        await screenReader.press(key === 'Space' ? ' ' : key);
                    }
                }
            });
        }
    });
}

/**
 * Define a test that records a page as the screen reader reads it item by item, from the "Before" button to the "After"
 * one, and compares it with its snapshot.
 * @param {string} title The title of the test and of the snapshot.
 * @param {RenderPage} render Render the page in the container. The container is removed at the end of the test.
 */
export function reading(title, render) {
    testRecording(title, render, () =>
        screenReader.step('Read to the "After" button', async () => {
            /** @type {string[]} */
            let phrases = [];
            for (let i = 0, stuck = 0; i < MAX_ITEMS && stuck < MAX_STUCK_ITEMS; i++) {
                const { length } = phrases;
                await screenReader.next();
                phrases = await screenReader.spokenPhraseLog();
                if (i === 0 && context.screenReader !== 'virtual' && BEFORE_BUTTON.test(phrases.join(' '))) {
                    // A real screen reader starts from the button, or from what is before it: it depends on the time.
                    await screenReader.clearSpokenPhraseLog();
                    phrases = [];
                }
                if (phrases.at(-1)?.includes('After')) {
                    return;
                }
                const heard = phrases.slice(0, length);
                stuck = phrases.slice(length).every((phrase) => heard.includes(phrase)) ? stuck + 1 : 0;
            }
            throw new Error(
                `The screen reader did not get to the "After" button. The last phrases: ${phrases.slice(-5).join(' | ')}`
            );
        })
    );
}
