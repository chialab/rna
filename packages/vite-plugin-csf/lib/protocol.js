import { changedGlobals } from './globals.js';

/**
 * @import { GlobalValues } from './globals.js'
 * @import { Args, ArgTypes, GlobalType } from './types.js'
 */

/**
 * The messages between the page of a viewer and the frame of a story (`postMessage`), and the URL of the frame.
 *
 * - frame → page: `csf:rendered`, `csf:axe-result`, `csf:resize` (for the framed canvases of the docs);
 * - page → frame: `csf:update-args`, `csf:update-globals`, `csf:run-axe`.
 */

/**
 * Accessibility violation found by axe on a story.
 * @typedef {Object} AxeViolation
 * @property {'minor' | 'moderate' | 'serious' | 'critical' | string} impact
 * @property {string} id Rule id, `color-contrast`.
 * @property {string} description
 * @property {string} helpUrl
 * @property {{ target: string; html: string }[]} [nodes] The elements that fail.
 */

/**
 * The story rendered: the args it renders with (the defaults merged with the overrides), and the markup it rendered
 * with them (`source`; absent: the written source is shown).
 * @typedef {{ type: 'csf:rendered'; id: string; args: Args; argTypes: ArgTypes; source?: string }} RenderedMessage
 */

/**
 * The result of an axe run on the story (`csf:run-axe`): the violations, the rules that passed and the ones axe could
 * not decide on.
 * @typedef {{ type: 'csf:axe-result'; id: string; violations: AxeViolation[]; passes: number; incomplete: number; error?: string }} AxeResultMessage
 */

/**
 * How tall the story of an embedded frame is (`embed`), for the frame to follow it. A fullscreen layout fills the frame:
 * it has no height of its own.
 * @typedef {{ type: 'csf:resize'; height: number; layout?: string }} ResizeMessage
 */

/**
 * @typedef {{ type: 'csf:update-args'; args: Args }} UpdateArgsMessage
 * @typedef {{ type: 'csf:run-axe' }} RunAxeMessage
 */

/**
 * The globals chosen in the page: the frame applies them without being loaded again.
 * @typedef {{ type: 'csf:update-globals'; globals: GlobalValues }} UpdateGlobalsMessage
 */

/**
 * @typedef {RenderedMessage | AxeResultMessage | ResizeMessage} FrameMessage
 * @typedef {UpdateArgsMessage | UpdateGlobalsMessage | RunAxeMessage} PageMessage
 * @typedef {FrameMessage | PageMessage} Message
 */

/**
 * Whether `data` is a message of this type.
 * @template {Message['type']} T
 * @param {unknown} data
 * @param {T} type
 * @returns {data is Extract<Message, { type: T }>}
 */
export const isMessage = (data, type) =>
    typeof data === 'object' && data !== null && /** @type {{ type?: unknown }} */ (data).type === type;

/**
 * Whether two sets of globals have the same values.
 * @param {GlobalValues} a
 * @param {GlobalValues} b
 */
export const sameGlobals = (a, b) => Object.keys({ ...a, ...b }).every((key) => a[key] === b[key]);

/**
 * Keep only what can cross `postMessage` as JSON: drops functions, DOM nodes and cycles, writes BigInts as strings. An
 * object referenced more than once, but not by itself, is kept every time: only the objects of the path from the root
 * to a value are checked for cycles.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function toCloneable(value) {
    /** @type {object[]} */
    const ancestors = [];
    return JSON.parse(
        JSON.stringify(value, function (_key, item) {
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

/**
 * Parse a JSON object, as found in the `args` and `globals` parameters. Anything else is an empty object.
 * @param {string | null | undefined} raw
 * @returns {Record<string, unknown>}
 */
export function parseJsonObject(raw) {
    try {
        const json = JSON.parse(raw ?? '');
        return typeof json === 'object' && json !== null && !Array.isArray(json) ? json : {};
    } catch {
        return {};
    }
}

/**
 * `base?key=value&…`: objects are written as JSON, empty values are left out; the slashes are kept, for readable URLs.
 * @param {string} base
 * @param {Record<string, string | object | undefined>} params
 */
export function withQuery(base, params) {
    const query = Object.entries(params).flatMap(([key, value]) => {
        const text = typeof value === 'object' && Object.keys(value).length ? JSON.stringify(value) : value;
        return typeof text === 'string' && text ? [`${key}=${encodeURIComponent(text).replaceAll('%2F', '/')}`] : [];
    });
    return query.length ? `${base}${base.includes('?') ? '&' : '?'}${query.join('&')}` : base;
}

/**
 * @typedef {Object} PreviewOptions
 * @property {Args} [args] The args that override the ones of the story.
 * @property {GlobalValues} globals The values of the globals: only the ones that differ from the defaults are written.
 * @property {GlobalType[]} globalTypes
 * @property {Record<string, string>} globalParams Globals also passed as URL parameters, by global id.
 * @property {boolean} [embed] The frame is embedded in a page: it tells the page how tall the story is.
 * @property {'story' | 'docs'} [viewMode] `docs` for the framed canvases of the docs, which do not run `play`.
 */

/**
 * The URL of the frame of a story, the same for the page of the story and for the framed canvases of the docs, so that
 * a story gets the same globals in both.
 * @param {string} page The URL of the page of the frame.
 * @param {string} id
 * @param {PreviewOptions} options
 */
export function previewUrl(page, id, { args = {}, globals, globalTypes, globalParams, embed = false, viewMode }) {
    // Globals the stories read from the URL, like the language of an i18n library.
    const params = Object.fromEntries(Object.entries(globalParams).map(([global, param]) => [param, globals[global]]));
    const url = withQuery(page, {
        id,
        viewMode: viewMode === 'docs' ? viewMode : undefined,
        args,
        globals: changedGlobals(globalTypes, globals),
        ...params,
    });
    return embed ? `${url}&embed` : url;
}
