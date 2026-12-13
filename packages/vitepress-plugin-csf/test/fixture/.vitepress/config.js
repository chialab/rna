import csf from '@chialab/vitepress-plugin-csf';
import { mergeConfig } from 'vite';
import { defineConfig } from 'vitepress';
import llmstxt from 'vitepress-plugin-llms';
import site from '../site.js';
import viteConfig from '../vite.config.js';

/**
 * The site of the fixture: a page for every MDX page and every story (`docs/components/[id].md`), and the
 * markdown of the docs pages for the machines (`vitepress-plugin-llms`, after the plugins of the stories), without the
 * pages of the stories. The dynamic route gives the local search the render of its pages. Its Vite config extends the one of the fixture, which has the stories.
 */
/** The pages of the stories: the docs page of a component is the index of its folder. */
const STORIES = 'components/**/!(index).md';

export default defineConfig({
    title: 'Fixture',
    srcDir: 'docs',
    themeConfig: { search: { provider: 'local' } },
    vite: mergeConfig(viteConfig, { plugins: [csf(site), llmstxt({
            ignoreFiles: [STORIES],
            ignoreFilesPerOutput: { pages: [`!${STORIES}`], llmsTxt: [`!${STORIES}`], llmsFullTxt: [`!${STORIES}`] },
        })] }),
});
