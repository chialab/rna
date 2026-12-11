import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import csfVisualRegressionPlugin from '../../lib/index.js';

const root = fileURLToPath(new URL('.', import.meta.url));
/** Where the screenshots go: a temporary directory of the test, in the fixture, where the browser mode can write. */
const screenshots = process.env.CSF_VISUAL_REGRESSION_SCREENSHOTS ?? join(root, '__screenshots__');

/** The visual tests of the fixture, as a project of `@chialab/vite-plugin-csf` configures them. */
export default defineConfig({
    cacheDir: join(screenshots, '.vite'),
    plugins: [
        csfVisualRegressionPlugin({
            project: join(root, 'project-preview.js'),
            previewFile: join(root, 'preview.js'),
        }),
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
