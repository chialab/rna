import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import a11yPlugin from '../../lib/index.js';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
    cacheDir: join(root, '.tmp-vite'),
    plugins: [a11yPlugin()],
    test: {
        include: ['*.a11y.js'],
        browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
            screenshotFailures: false,
        },
    },
});
