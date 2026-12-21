import 'vitest';

/** The screen readers that the plugin drives. */
export type ScreenReaderName = 'virtual' | 'voiceover' | 'nvda' | 'orca';

/** The commands of a screen reader that a test can send. */
export type ScreenReaderCommand = 'next' | 'previous' | 'act' | 'press' | 'type';

/** What the plugin passes to the tests, through `inject`. */
export interface GuidepupContext {
    /** The screen reader of the project. */
    screenReader: ScreenReaderName;
    /** The phrases to drop from the recordings, besides the default ones of the screen reader. */
    ignore: { source: string; flags: string }[];
}

/** The phrases spoken during a step of a test. */
export interface Recording {
    label: string;
    phrases: string[];
}

interface SpeechMatchers<R = unknown> {
    /**
     * Compare what the screen reader said in the steps of the test with the snapshot
     * `__speech__/<test file>/<test name>.<screen reader>.txt`, next to the test file.
     */
    toMatchSpeechSnapshot(): Promise<R>;
}

declare module 'vitest' {
    // biome-ignore lint/suspicious/noExplicitAny: the type parameters must be the same as in the declaration of vitest.
    interface Matchers<T = any> extends SpeechMatchers<T> {}
    interface ProvidedContext {
        guidepup: GuidepupContext;
    }
}

declare module 'vitest/browser' {
    interface BrowserCommands {
        _guidepupStart: () => Promise<void>;
        _guidepupCommand: (
            command: ScreenReaderCommand | 'spokenPhraseLog' | 'clearSpokenPhraseLog',
            ...args: string[]
        ) => Promise<string[] | undefined>;
    }
}
