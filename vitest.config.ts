import { playwright } from '@vitest/browser-playwright';
import { configDefaults, defineConfig } from 'vitest/config';

const browserTests = 'packages/*/test/**/*.browser.spec.{js,ts,tsx}';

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
                    exclude: [...configDefaults.exclude, browserTests],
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
