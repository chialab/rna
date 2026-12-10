import type { FrameMessage, Message, PageMessage } from '@chialab/vite-plugin-csf/protocol';

export type {
    AxeResultMessage,
    AxeViolation,
    RenderedMessage,
    ResizeMessage,
    RunAxeMessage,
    UpdateArgsMessage,
    UpdateGlobalsMessage,
} from '@chialab/vite-plugin-csf/protocol';
export { sameGlobals, toCloneable } from '@chialab/vite-plugin-csf/protocol';

/** The docs page followed a link to one of its headings: the shell replaces the hash of its address with it. */
export type HashMessage = {
    type: 'workbench:hash';
    /** The hash of the heading, `#usage`. */
    hash: string;
};

/** Messages exchanged between the shell and the preview iframe (`postMessage`). */
export type PreviewToShell = FrameMessage | HashMessage;
export type ShellToPreview = PageMessage;

/** Whether `data` is a message of this type. */
export const isMessage = <T extends (Message | HashMessage)['type']>(
    data: unknown,
    type: T
): data is Extract<Message | HashMessage, { type: T }> =>
    typeof data === 'object' && data !== null && (data as { type?: unknown }).type === type;
