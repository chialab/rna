import { type IndexEntry, sanitize } from '@chialab/vite-plugin-csf';
import { changedGlobals, type GlobalType, type GlobalValues } from './globals.ts';

/**
 * The URLs of the workbench: every entry has its own path from the base URL, made of its title, one segment per level
 * (`Interaction/Button` → `interaction/button/`), and of the name of the story (`interaction/button/with-icon/`). The
 * docs page of a title is at the path of the title. The args are in the query (a JSON object); the globals are not part of
 * the URL, the shell keeps them in the storage of the browser. The base URL itself is the home page.
 *
 * The URLs of Storybook still work, so existing links do: the shell turns them into the new ones.
 * - `?path=/story/<id>` and `?path=/docs/<id>` (the query of the shell)
 * - `?id=<id>&viewMode=story|docs`, the form used by `iframe.html`
 * The `globals` parameter of those URLs (and of the older ones of the workbench) is still read, and stored.
 * The compact syntax of Storybook for args and globals (`a:1;b:!true`) is not supported.
 */

export type ViewMode = 'story' | 'docs';

export interface Location {
    /** The path of an entry, from the base URL, with the trailing slash (`interaction/button/with-icon/`). */
    route?: string;
    /** The id of an entry, from a Storybook URL. */
    id?: string;
    args: Record<string, unknown>;
    /** Globals in the query: only in older URLs, the shell stores them and leaves them out of the URL. */
    globals: Record<string, unknown>;
    /** The location is a URL of Storybook: the shell replaces it with the path of the entry. */
    legacy: boolean;
}

/** Parse a JSON object, as found in the `args` and `globals` parameters. Anything else is an empty object. */
export function parseJsonObject(raw: string | null | undefined): Record<string, unknown> {
    try {
        const json = JSON.parse(raw ?? '');
        return typeof json === 'object' && json !== null && !Array.isArray(json) ? json : {};
    } catch {
        return {};
    }
}

/** `base?key=value&…`: objects are written as JSON, empty values are left out. */
export function withQuery(base: string, params: Record<string, string | object | undefined>): string {
    const query = Object.entries(params).flatMap(([key, value]) => {
        const text = typeof value === 'object' && Object.keys(value).length ? JSON.stringify(value) : value;
        return typeof text === 'string' && text ? [`${key}=${encodeURIComponent(text).replaceAll('%2F', '/')}`] : [];
    });
    return query.length ? `${base}?${query.join('&')}` : base;
}

/** `interaction/button/with-icon/`: the path of an entry from the base URL, the title and, for a story, its name. */
export function routePath(entry: Pick<IndexEntry, 'type' | 'title' | 'name'>): string {
    const segments = entry.title.split('/').map(sanitize);
    if (entry.type === 'story') {
        segments.push(sanitize(entry.name));
    }
    return `${segments
        .filter(Boolean)
        .map((segment) => encodeURIComponent(segment))
        .join('/')}/`;
}

/** The URL of an entry: its path from the base URL, with the args that are set. */
export const routeUrl = (
    base: string,
    entry: Pick<IndexEntry, 'type' | 'title' | 'name'>,
    args: Record<string, unknown> = {}
): string => withQuery(`${base}${routePath(entry)}`, { args });

/**
 * The URL of the entry with the given id: its path when the entry is known, otherwise the Storybook URL, which the
 * shell turns into the path once it has the index.
 */
export function idUrl(base: string, entries: IndexEntry[], viewMode: ViewMode, id: string): string {
    const entry = entries.find((item) => item.id === id);
    return entry ? routeUrl(base, entry) : withQuery(base, { path: `/${viewMode}/${id}` });
}

/** Where a URL of the workbench points: the path of an entry, or the id in the query of a Storybook URL. */
export function parseLocation(pathname: string, search: string, base: string): Location {
    const params = new URLSearchParams(search);
    const args = parseJsonObject(params.get('args'));
    const globals = parseJsonObject(params.get('globals'));
    const path = pathname.startsWith(base) ? pathname.slice(base.length).replace(/\/*$/, '') : '';
    if (path) {
        return { route: `${path}/`, args, globals, legacy: false };
    }
    const id = params.get('path')?.match(/^\/(?:story|docs)\/(.+)$/)?.[1] ?? params.get('id') ?? undefined;
    return { id: id ? decodeURIComponent(id) : undefined, args, globals, legacy: id !== undefined };
}

/** The entry a location points to; `undefined` for the home page and for unknown paths and ids. */
export function findEntry<T extends IndexEntry>(entries: T[], location: Location): T | undefined {
    const { route, id } = location;
    return route !== undefined
        ? entries.find((entry) => routePath(entry) === route)
        : entries.find((entry) => entry.id === id);
}

/** Path of the pages of the workbench (the shell, the preview, the docs) from the base URL. */
export const WORKBENCH_PATH = 'workbench/';

/** Where `iframe.html?...` (the preview URL of Storybook) goes: the docs page or the preview, with the same query. */
export function iframeTarget(search: string, base: string): string {
    const docs = new URLSearchParams(search).get('viewMode') === 'docs';
    return `${base}${WORKBENCH_PATH}${docs ? 'docs/docs.html' : 'preview/preview.html'}${search}`;
}

/** What the page of an entry is shown with (`previewUrl`). */
export interface PreviewOptions {
    /** The args that override the ones of the story. */
    args?: Record<string, unknown>;
    /** The values of the globals: only the ones that differ from the defaults are written. */
    globals: GlobalValues;
    globalTypes: GlobalType[];
    /** Globals also passed as URL parameters, by global id (`globalParams` of the configuration). */
    globalParams: Record<string, string>;
    /** The preview is embedded in a page (`embed`): it tells the host how tall the story is. */
    embed?: boolean;
    /** The view mode of the story: `docs` for the framed canvases of the docs pages, which do not run `play`. */
    viewMode?: 'story' | 'docs';
}

/**
 * The URL of the page that shows an entry, from the base URL: the preview of a story, or the docs page. The same for the
 * frame of the shell and for the framed canvases of the docs, so that a story gets the same globals in both.
 */
export function previewUrl(
    base: string,
    entry: Pick<IndexEntry, 'id' | 'type'>,
    { args = {}, globals, globalTypes, globalParams, embed = false, viewMode }: PreviewOptions
): string {
    // Globals the stories read from the URL (`globalParams`), like the language of an i18n library.
    const params = Object.fromEntries(Object.entries(globalParams).map(([id, param]) => [param, globals[id]]));
    const changed = changedGlobals(globalTypes, globals);
    const url =
        entry.type === 'docs'
            ? withQuery(`${base}${WORKBENCH_PATH}docs/docs.html`, { id: entry.id, globals: changed, ...params })
            : withQuery(`${base}${WORKBENCH_PATH}preview/preview.html`, {
                  id: entry.id,
                  viewMode: viewMode === 'docs' ? viewMode : undefined,
                  args,
                  globals: changed,
                  ...params,
              });
    return embed ? `${url}&embed` : url;
}
