declare const STORYBOOK_ENV: 'dna';
declare const LOGLEVEL: 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'silent' | undefined;

declare global {
    interface Window {
        STORYBOOK_ENV: 'dna';
    }
}

export {};
