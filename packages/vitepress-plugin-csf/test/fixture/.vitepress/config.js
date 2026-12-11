import csf, { searchRender, storyFiles } from '@chialab/vitepress-plugin-csf';
import { defineConfig } from 'vitepress';
import llmstxt from 'vitepress-plugin-llms';
import preview from '../preview.js';

/**
 * The site of the fixture: a page for every MDX page and every story (`docs/components/[id].md`), and the
 * markdown of the docs pages for the machines (`vitepress-plugin-llms`, after the plugins of the stories), without the
 * pages of the stories.
 */
export default defineConfig({
    title: 'Fixture',
    srcDir: 'docs',
    themeConfig: { search: { provider: 'local', options: { _render: searchRender(preview) } } },
    vite: { plugins: [csf(preview), llmstxt({ ignoreFiles: storyFiles(preview) })] },
});
