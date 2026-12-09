import type { Args, ArgTypes, GlobalValues } from '@chialab/vite-plugin-csf';
import type { AxeViolation } from '../core/axe.ts';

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

export type PreviewToShell = RenderedMessage | AxeResultMessage | ResizeMessage;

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

/** Keep only what can cross `postMessage`: drops functions, DOM nodes and cycles. */
export function toCloneable<T>(value: T): T {
    const seen = new WeakSet<object>();
    return JSON.parse(
        JSON.stringify(value, (_key, item) => {
            if (typeof item === 'function' || item instanceof Node) {
                return;
            }
            if (typeof item === 'object' && item !== null) {
                if (seen.has(item)) {
                    return;
                }
                seen.add(item);
            }
            return item;
        }) ?? 'null'
    );
}
