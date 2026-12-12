import { entries } from 'virtual:csf/index';
import { globalTypes, route, tools } from 'virtual:vitepress-plugin-csf/config';
import { normalizeGlobals } from '@chialab/vite-plugin-csf';
import { useData, withBase } from 'vitepress';
import { computed, shallowRef } from 'vue';
import { entryLink } from '../links.js';

/**
 * @import { GlobalValues } from '@chialab/vite-plugin-csf'
 */

const GLOBALS_KEY = 'vitepress-plugin-csf:globals';

/**
 * A value of the storage of the browser.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
export function readStored(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
    } catch {
        return fallback;
    }
}

/**
 * @param {string} key
 * @param {unknown} value
 */
export function writeStored(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // A storage that is full or not available: the value is only for this page.
    }
}

/** The globals of the stories, the same in every page: the defaults until the page reads the stored ones. */
export const globals = shallowRef(normalizeGlobals(globalTypes, {}));

/** Read the stored globals: in the browser only, once the page is mounted, so that the server render matches. */
export function loadGlobals() {
    globals.value = normalizeGlobals(globalTypes, readStored(GLOBALS_KEY, {}));
}

/**
 * Set a global, for every page.
 * @param {string} id
 * @param {string} value
 */
export function setGlobal(id, value) {
    globals.value = { ...globals.value, [id]: value };
    writeStored(GLOBALS_KEY, globals.value);
}

/**
 * Follow the globals set in the other tabs of the site.
 * @param {StorageEvent} event
 */
export function onStorage(event) {
    if (event.key === GLOBALS_KEY) {
        loadGlobals();
    }
}

/**
 * Whether a tool of the preview is shown (`tools` of the configuration).
 * @param {string} id
 */
export const hasTool = (id) => tools[id] !== false;

/**
 * The globals for the stories: the ones without their tool have their default value, and the automatic theme is the
 * one of the site.
 * @returns {import('vue').ComputedRef<GlobalValues>}
 */
export function useStoryGlobals() {
    const { isDark } = useData();
    return computed(() => {
        /** @type {GlobalValues} */
        const values = { ...globals.value };
        for (const type of globalTypes) {
            if (!hasTool(type.id) && type.default !== undefined) {
                values[type.id] = type.default;
            }
        }
        return values.theme === 'auto' ? { ...values, theme: isDark.value ? 'dark' : 'light' } : values;
    });
}

const PANEL_KEY = 'vitepress-plugin-csf:panel-collapsed';

/** Whether the panel of the tools of the story page is collapsed, in every page: read once the page is mounted. */
export const panelCollapsed = shallowRef(false);

/** Read the stored state of the panel of the tools. */
export function loadPanel() {
    panelCollapsed.value = readStored(PANEL_KEY, /** @type {unknown} */ (false)) === true;
}

/** Collapse or expand the panel of the tools, for every page. */
export function togglePanel() {
    panelCollapsed.value = !panelCollapsed.value;
    writeStored(PANEL_KEY, panelCollapsed.value);
}

/**
 * The URL of the page of an entry, by its id: its docs page or the page of its story (`entryLink`). An entry that is not
 * in the index is a docs page when its id ends with `--docs`, a story otherwise.
 * @param {string} id
 * @param {boolean} cleanUrls The clean URLs of VitePress: the pages without `.html`.
 */
export function pageUrlOf(id, cleanUrls) {
    const entry = entries.find((item) => item.id === id) ?? {
        id,
        type: id.endsWith('--docs') ? 'docs' : 'story',
    };
    return withBase(entryLink(route, entry, cleanUrls ? '' : '.html'));
}

/**
 * The URL of the page of an entry: its docs page or the page of its story (`pageUrlOf`).
 * @returns {(id: string) => string}
 */
export function usePageUrl() {
    const { site } = useData();
    return (id) => pageUrlOf(id, site.value.cleanUrls ?? false);
}

/** The path of the page of the frame of the stories, without the base URL. */
export const PREVIEW_PATH = '/__csf/preview.html';

/** The URL of the page of the frame of the stories. */
export const previewPage = () => withBase(PREVIEW_PATH);
