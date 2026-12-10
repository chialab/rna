import csf, { searchRender } from '@chialab/vitepress-plugin-csf';
import { defineConfig } from 'vitepress';
import preview from '../preview.js';

/** The site of the fixture: a page for every MDX page and every story (`docs/components/[id].md`). */
export default defineConfig({
    title: 'Fixture',
    srcDir: 'docs',
    themeConfig: { search: { provider: 'local', options: { _render: searchRender(preview) } } },
    vite: { plugins: [csf(preview)] },
});
