import csf, { searchRender, storyFiles } from '@chialab/vitepress-plugin-csf';
import { mergeConfig } from 'vite';
import { defineConfig } from 'vitepress';
import llmstxt from 'vitepress-plugin-llms';
import site from '../site.js';
import viteConfig from '../vite.config.js';

/**
 * The site of the fixture: a page for every MDX page and every story (`docs/components/[id].md`), and the
 * markdown of the docs pages for the machines (`vitepress-plugin-llms`, after the plugins of the stories), without the
 * pages of the stories. Its Vite config extends the one of the fixture, which has the stories.
 */
export default defineConfig({
    title: 'Fixture',
    srcDir: 'docs',
    themeConfig: { search: { provider: 'local', options: { _render: searchRender(viteConfig, site) } } },
    vite: mergeConfig(viteConfig, { plugins: [csf(site), llmstxt({ ignoreFiles: storyFiles(viteConfig, site) })] }),
});
