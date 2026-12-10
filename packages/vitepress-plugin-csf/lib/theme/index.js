import { entries } from 'virtual:vitepress-plugin-csf/index';
import { useData, useRouter } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { defineComponent, h, onBeforeUnmount, onMounted } from 'vue';
import ArgTypes from './arg-types.js';
import CopyMarkdown from './copy-markdown.js';
import LinkTo from './link-to.js';
import { loadClosedSections } from './section.js';
import { buildInitialSidebar, buildSidebar, sidebarEntries } from './sidebar.js';
import { loadGlobals, onStorage, usePageUrl } from './state.js';
import Story from './story.js';
import StoryPage from './story-page.js';
import { connectTests } from './tests.js';
import { DesignToken, TokenGrid } from './tokens.js';

/**
 * @import { Ref } from 'vue'
 * @import { SiteData } from 'vitepress'
 */

/** The data of the site, from `enhanceApp`: the layout gives it the whole sidebar once the page is in the browser. */
let site = /** @type {Ref<SiteData> | undefined} */ (undefined);

/** Whether the site has the sidebar of the theme, and not one of its own. */
let themeSidebar = false;

import 'virtual:vitepress-plugin-csf/theme.css';
import './style.css';

/**
 * @import { Theme } from 'vitepress'
 */

/**
 * Whether a key event comes from a field, where the keys are text.
 * @param {KeyboardEvent} event
 */
const inField = (event) => {
    const target = /** @type {HTMLElement | null} */ (event.target);
    return !!target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
};

/** The layout of the default theme, with the "Copy as Markdown" button. */
const Layout = defineComponent({
    name: 'MdxLayout',
    setup() {
        const router = useRouter();
        const { params } = useData();
        const pageUrl = usePageUrl();

        /**
         * The last navigation of the keys: the router changes the URL before it loads the page and its params, so a key
         * pressed in the meantime waits for it, or it would move from the page before.
         */
        let navigation = Promise.resolve();

        /** `[` and `]`: the previous and the next entry, in the order of the sidebar. */
        const onKeyDown = (/** @type {KeyboardEvent} */ event) => {
            if (
                (event.key !== '[' && event.key !== ']') ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                inField(event)
            ) {
                return;
            }
            event.preventDefault();
            const step = event.key === ']' ? 1 : -1;
            navigation = navigation
                .then(async () => {
                    const list = sidebarEntries(entries);
                    const index = list.findIndex((entry) => entry.id === params.value?.id);
                    const next = index === -1 ? undefined : list[index + step];
                    if (next) {
                        await router.go(pageUrl(next.id));
                    }
                })
                // A failed navigation does not stop the next ones.
                .catch((error) => console.error(error));
        };

        onMounted(() => {
            if (site && themeSidebar) {
                site.value = {
                    ...site.value,
                    themeConfig: { ...site.value.themeConfig, sidebar: buildSidebar(entries) },
                };
            }
            loadGlobals();
            loadClosedSections();
            connectTests();
            addEventListener('storage', onStorage);
            addEventListener('keydown', onKeyDown);
        });
        onBeforeUnmount(() => {
            removeEventListener('storage', onStorage);
            removeEventListener('keydown', onKeyDown);
        });

        return () =>
            h(DefaultTheme.Layout, null, {
                'doc-before': () => h(CopyMarkdown),
            });
    },
});

/**
 * The theme of a site: the default theme of VitePress, with the stories and the docs in the sidebar
 * and the components of the pages (`Story`, `StoryPage`, `ArgTypes`, `LinkTo`, `DesignToken`, `TokenGrid`).
 * @type {Theme}
 */
export default {
    extends: DefaultTheme,
    Layout,
    enhanceApp({ app, siteData }) {
        // The data of the site is read-only: a copy with the sidebar replaces it. A sidebar of the site wins. The pages
        // are rendered, and then hydrated, with the sidebar of their section; the layout then shows the whole one.
        const { themeConfig } = siteData.value;
        site = siteData;
        themeSidebar = !themeConfig.sidebar;
        siteData.value = {
            ...siteData.value,
            themeConfig: { ...themeConfig, sidebar: themeConfig.sidebar ?? buildInitialSidebar(entries) },
        };
        app.component('Story', Story);
        app.component('StoryPage', StoryPage);
        app.component('ArgTypes', ArgTypes);
        app.component('LinkTo', LinkTo);
        app.component('DesignToken', DesignToken);
        app.component('TokenGrid', TokenGrid);
    },
};
