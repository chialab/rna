import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import csfPlugin from '@chialab/vite-plugin-csf/vite';
import csfVisualRegressionPlugin from '../../lib/index.js';

const root = fileURLToPath(new URL('.', import.meta.url));
/** Where the screenshots go: a temporary directory of the test, in the fixture, where the browser mode can write. */
const screenshots = process.env.CSF_VISUAL_REGRESSION_SCREENSHOTS ?? join(root, '__screenshots__');

/**
 * The visual tests of the fixture, as a project of `@chialab/vite-plugin-csf` configures them: the project annotations
 * and the stories modules come from the plugin of `@chialab/vite-plugin-csf` (`virtual:csf/project` and its index),
 * or from the `project` option and the default `include` when `CSF_VISUAL_REGRESSION_PROJECT` is set.
 */
export default defineConfig({
    cacheDir: join(screenshots, '.vite'),
    plugins: process.env.CSF_VISUAL_REGRESSION_PROJECT
        ? [
              csfVisualRegressionPlugin({
                  project: join(root, 'project-preview.js'),
                  previewFile: join(root, 'preview.js'),
              }),
          ]
        : [
              // The stories modules to transform: the ones of the index of the plugin.
              csfPlugin({ project: join(root, 'project-preview.js'), stories: ['*.stories.js'] }),
              csfVisualRegressionPlugin({ previewFile: join(root, 'preview.js') }),
          ],
    test: {
        // The stories of the fixture: the ones of `broken` are run alone, by the tests that expect them to fail.
        include: process.env.CSF_VISUAL_REGRESSION_INCLUDE?.split(',') ?? ['*.stories.js'],
        browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
            screenshotFailures: false,
            expect: {
                toMatchScreenshot: {
                    resolveScreenshotPath: ({ arg, browserName, ext }) => join(screenshots, `${arg}-${browserName}${ext}`),
                },
            },
        },
    },
});
