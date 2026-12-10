import type { Args, ArgTypes } from '@chialab/vite-plugin-csf';
import type { AxeViolation } from '../core/axe.ts';
import type { GlobalValues } from '../core/globals.ts';

/** Messages exchanged between the shell and the preview iframe (`postMessage`). */
export type RenderedMessage = {
    type: 'workbench:rendered';
    id: string;
    /** Args the story renders with (defaults merged with the overrides). */
    args: Args;
    argTypes: ArgTypes;
    /** Markup the story rendered with these args. Absent: show the written source. */
    source?: string;
};

/** Result of an axe run on the story (`workbench:run-axe`). */
export type AxeResultMessage = {
    type: 'workbench:axe-result';
    id: string;
    violations: AxeViolation[];
    /** Rules that passed. */
    passes: number;
    /** Rules axe could not decide on (needs review). */
    incomplete: number;
    error?: string;
};

/** How tall the story of an embedded preview is (`embed`), for the frame of the host to follow it. */
export type ResizeMessage = {
    type: 'workbench:resize';
    height: number;
    /** The layout of the story: a fullscreen one fills the frame, it has no height of its own. */
    layout?: string;
};

/** The docs page followed a link to one of its headings: the shell replaces the hash of its address with it. */
export type HashMessage = {
    type: 'workbench:hash';
    /** The hash of the heading, `#usage`. */
    hash: string;
};

export type PreviewToShell = RenderedMessage | AxeResultMessage | ResizeMessage | HashMessage;

export type UpdateArgsMessage = {
    type: 'workbench:update-args';
    args: Args;
};

export type RunAxeMessage = { type: 'workbench:run-axe' };

/** The globals chosen in the shell: the preview or the docs page applies them without being loaded again. */
export type UpdateGlobalsMessage = {
    type: 'workbench:update-globals';
    globals: GlobalValues;
};

export type ShellToPreview = UpdateArgsMessage | RunAxeMessage | UpdateGlobalsMessage;

/** Whether two sets of globals have the same values. */
export const sameGlobals = (a: GlobalValues, b: GlobalValues): boolean =>
    Object.keys({ ...a, ...b }).every((key) => a[key] === b[key]);

/** Whether `data` is a message of this type. */
export const isMessage = <T extends (PreviewToShell | ShellToPreview)['type']>(
    data: unknown,
    type: T
): data is Extract<PreviewToShell | ShellToPreview, { type: T }> =>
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
