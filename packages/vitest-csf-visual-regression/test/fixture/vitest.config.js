import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import csfVisualRegressionPlugin from '../../lib/index.js';

const root = fileURLToPath(new URL('.', import.meta.url));
/** Where the screenshots go: a temporary directory of the test. */
const screenshots = process.env.CSF_VISUAL_REGRESSION_SCREENSHOTS ?? join(root, '__screenshots__');

/** The visual tests of the fixture, as a project of `@chialab/vite-plugin-csf` configures them. */
export default defineConfig({
    cacheDir: join(screenshots, '.vite'),
    // The screenshots are written by the server of the browser mode, only where it is allowed to.
    server: { fs: { allow: [root, screenshots] } },
    plugins: [
        csfVisualRegressionPlugin({
            project: join(root, 'project.js'),
            previewFile: join(root, 'preview.js'),
        }),
    ],
    test: {
        include: ['**/*.stories.js'],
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
