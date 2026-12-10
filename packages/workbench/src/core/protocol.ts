import type { Args, ArgTypes, GlobalValues } from '@chialab/vite-plugin-csf';
import type { AxeViolation } from './axe.ts';

/**
 * The messages exchanged between the shell and the frames of the preview and of the docs pages (`postMessage`): the
 * payload of each type of message. What the preview and the docs pages send to the shell…
 */
export interface PreviewToShellMessages {
    'workbench:rendered': {
        id: string;
        /** Args the story renders with (defaults merged with the overrides). */
        args: Args;
        argTypes: ArgTypes;
        /** Markup the story rendered with these args. Absent: show the written source. */
        source?: string;
    };
    /** Result of an axe run on the story (`workbench:run-axe`). */
    'workbench:axe-result': {
        id: string;
        violations: AxeViolation[];
        /** Rules that passed. */
        passes: number;
        /** Rules axe could not decide on (needs review). */
        incomplete: number;
        error?: string;
    };
    /** How tall the story of an embedded preview is (`embed`), for the frame of the host to follow it. */
    'workbench:resize': {
        height: number;
        /** The layout of the story: a fullscreen one fills the frame, it has no height of its own. */
        layout?: string;
    };
    /** The docs page followed a link to one of its headings: the shell replaces the hash of its address with it. */
    'workbench:hash': {
        /** The hash of the heading, `#usage`. */
        hash: string;
    };
}

/** …and what the shell sends to them. */
export interface ShellToPreviewMessages {
    'workbench:update-args': { args: Args };
    'workbench:run-axe': Record<never, never>;
    /** The globals chosen in the shell: the preview or the docs page applies them without being loaded again. */
    'workbench:update-globals': { globals: GlobalValues };
}

type Messages = PreviewToShellMessages & ShellToPreviewMessages;

/** A message of the given types, with its payload. */
export type Message<T extends keyof Messages = keyof Messages> = { [K in T]: { type: K } & Messages[K] }[T];

export type PreviewToShell = Message<keyof PreviewToShellMessages>;
export type ShellToPreview = Message<keyof ShellToPreviewMessages>;

/** Whether `data` is a message of this type. */
export const isMessage = <T extends keyof Messages>(data: unknown, type: T): data is Message<T> =>
    typeof data === 'object' && data !== null && (data as { type?: unknown }).type === type;

/**
 * Keep only what can cross `postMessage` as JSON: drops functions, DOM nodes and cycles, writes BigInts as strings. An
 * object referenced more than once, but not by itself, is kept every time: only the objects of the path from the root to
 * a value are checked for cycles.
 */
export function toCloneable<T>(value: T): T {
    /** The objects from the root to the value being written: `JSON.stringify` walks the tree depth first. */
    const ancestors: object[] = [];
    return JSON.parse(
        JSON.stringify(value, function (this: unknown, _key, item: unknown) {
            if (typeof item === 'bigint') {
                return item.toString();
            }
            if (typeof item === 'function' || (typeof Node !== 'undefined' && item instanceof Node)) {
                return;
            }
            if (typeof item !== 'object' || item === null) {
                return item;
            }
            // The holder of the value (`this`) is the last ancestor: the ones after it are done.
            while (ancestors.length && ancestors.at(-1) !== this) {
                ancestors.pop();
            }
            if (ancestors.includes(item)) {
                return;
            }
            ancestors.push(item);
            return item;
        }) ?? 'null'
    );
}
