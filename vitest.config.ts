import { playwright } from '@vitest/browser-playwright';
import { configDefaults, defineConfig } from 'vitest/config';

const browserTests = 'packages/*/test/**/*.browser.spec.{js,ts,tsx}';
/**
 * The tests that build and serve a whole VitePress site, in a browser: they run alone, after the others, so they do not
 * slow down the tests with short timeouts that run alongside them (on the runners of Windows, above all).
 */
const siteTests = 'packages/vitepress-plugin-{csf,dtcg}/test/site.spec.js';

export default defineConfig({
    test: {
        coverage: {
            include: ['packages/*/lib'],
            reporter: [['clover'], ['html']],
        },
        projects: [
            {
                extends: true,
                test: {
                    name: 'node',
                    exclude: [...configDefaults.exclude, browserTests, siteTests],
                },
            },
            {
                extends: true,
                test: {
                    name: 'site',
                    include: [siteTests],
                    // After the other projects (`groupOrder` 0).
                    sequence: { groupOrder: 1 },
                },
            },
            {
                extends: true,
                optimizeDeps: {
                    exclude: ['@chialab/dna', '@chialab/dna/jsx-runtime', '@chialab/dna/jsx-dev-runtime'],
                },
                test: {
                    name: 'browser',
                    include: [browserTests],
                    browser: {
                        enabled: true,
                        headless: true,
                        screenshotFailures: false,
                        provider: playwright(),
                        instances: [{ browser: 'chromium' }],
                    },
                },
            },
        ],
    },
});
