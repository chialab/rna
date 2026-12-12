import { entries } from 'virtual:csf/index';
import { inBrowser, onContentUpdated } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { defineComponent, h, onBeforeUnmount, onMounted } from 'vue';
import { storybookEntry } from '../links.js';
import ArgTypes from './arg-types.js';
import LinkTo from './link-to.js';
import { loadClosedSections } from './section.js';
import { buildInitialSidebar, buildSidebar } from './sidebar.js';
import { loadGlobals, onStorage, pageUrlOf } from './state.js';
import Story from './story.js';
import StoryPage from './story-page.js';
import { DesignToken, TokenGrid } from './tokens.js';

/**
 * @import { Ref } from 'vue'
 * @import { SiteData } from 'vitepress'
 */

/** The data of the site, from `enhanceApp`: the layout gives it the whole sidebar once the page is in the browser. */
let site = /** @type {Ref<SiteData> | undefined} */ (undefined);

/** Whether the site has the sidebar of the theme, and not one of its own. */
let themeSidebar = false;

/**
 * The headings in a disclosure stay out of the outline of the page (`ignore-header` of VitePress): they are hidden
 * while it is closed. Before the outline reads them: the layout registers its callback before the outline does.
 */
const hideDisclosedHeadings = () => {
    for (const heading of document.querySelectorAll('.VPDoc details :is(h1, h2, h3, h4, h5, h6)')) {
        heading.classList.add('ignore-header');
    }
};

import 'virtual:vitepress-plugin-csf/theme.css';
import './style.css';

/**
 * @import { Theme } from 'vitepress'
 */

/**
 * The layout of the default theme, which gives the site the whole sidebar once it runs. Its slots are the ones of the
 * layout of the default theme (`layout-bottom`, `doc-before`, `nav-bar-content-after`, …), to extend it:
 * `Layout: () => h(theme.Layout, null, { 'layout-bottom': () => h(MyFooter) })`.
 */
const Layout = defineComponent({
    name: 'MdxLayout',
    setup(_, { slots }) {
        const showSidebar = () => {
            if (site && themeSidebar) {
                site.value = {
                    ...site.value,
                    themeConfig: { ...site.value.themeConfig, sidebar: buildSidebar(entries) },
                };
            }
        };
        onContentUpdated(hideDisclosedHeadings);

        onMounted(() => {
            showSidebar();
            loadGlobals();
            loadClosedSections();
            addEventListener('storage', onStorage);
        });
        onBeforeUnmount(() => {
            removeEventListener('storage', onStorage);
        });

        return () => h(DefaultTheme.Layout, null, slots);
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
    enhanceApp({ app, router, siteData }) {
        // The data of the site is read-only: a copy with the sidebar replaces it. A sidebar of the site wins. The pages
        // are rendered, and then hydrated, with the sidebar of their section; the layout then shows the whole one.
        const { themeConfig } = siteData.value;
        site = siteData;
        themeSidebar = !themeConfig.sidebar;
        siteData.value = {
            ...siteData.value,
            themeConfig: { ...themeConfig, sidebar: themeConfig.sidebar ?? buildInitialSidebar(entries) },
        };
        // The links of Storybook (`?path=/docs/<id>`, `?path=/story/<id>`) go to the page of their entry: the links of the
        // docs written for Storybook, and the URLs of a site that was a Storybook, which open on any page of the site.
        const beforeRouteChange = router.onBeforeRouteChange;
        router.onBeforeRouteChange = async (to) => {
            const id = inBrowser ? storybookEntry(to) : undefined;
            if (id) {
                // In place of the URL of Storybook when the site opens on it, after the page of the link otherwise.
                const replace = storybookEntry(location.href) === id;
                await router.go(pageUrlOf(id, siteData.value.cleanUrls ?? false), { replace });
                return false;
            }
            return beforeRouteChange?.(to);
        };
        app.component('Story', Story);
        app.component('StoryPage', StoryPage);
        app.component('ArgTypes', ArgTypes);
        app.component('LinkTo', LinkTo);
        app.component('DesignToken', DesignToken);
        app.component('TokenGrid', TokenGrid);
    },
};
