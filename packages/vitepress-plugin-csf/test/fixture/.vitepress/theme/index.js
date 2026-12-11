import theme from '@chialab/vitepress-plugin-csf/theme';
import { h } from 'vue';

/** The theme of the plugin, with a footer of its own in a slot of the layout. */
export default {
    ...theme,
    Layout: () => h(theme.Layout, null, { 'layout-bottom': () => h('footer', { class: 'site-footer' }, 'Footer') }),
};
