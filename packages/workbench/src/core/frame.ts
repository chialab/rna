import { globalTypes } from 'virtual:workbench/config';
import { type GlobalValues, normalizeGlobals } from '@chialab/vite-plugin-csf';
import { isMessage } from './protocol.ts';
import { parseJsonObject } from './routes.ts';

/**
 * What the pages framed by the shell, the preview of a story (`<wb-preview>`) and the docs page (`<wb-docs>`), share.
 */

/** The query string of the page: the initial values of the properties of its element. */
export const params: URLSearchParams = new URLSearchParams(location.search);

/** The globals of the query string of the page. */
export const paramsGlobals = (): GlobalValues => normalizeGlobals(globalTypes, parseJsonObject(params.get('globals')));

/** The text of an error for the page, with its stack. */
export const errorText = (error: unknown): string =>
    error instanceof Error ? `${error.message}\n\n${error.stack ?? ''}` : String(error);

/**
 * The globals chosen in the shell (`workbench:update-globals`), when the data of a message has other ones than the
 * current ones: the page applies them without being loaded again.
 */
export function updatedGlobals(data: unknown, current: GlobalValues): GlobalValues | undefined {
    if (!isMessage(data, 'workbench:update-globals')) {
        return undefined;
    }
    const globals = normalizeGlobals(globalTypes, data.globals);
    return Object.keys({ ...globals, ...current }).every((key) => globals[key] === current[key]) ? undefined : globals;
}
