import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import guidepupPlugin from '../../lib/index.js';

const root = fileURLToPath(new URL('.', import.meta.url));

/**
 * The tests of the fixture, on the virtual screen reader.
 */
export default defineConfig({
    cacheDir: join(root, '.tmp-vite'),
    plugins: [guidepupPlugin({ ignore: [/^ignored phrase$/] })],
    test: {
        include: ['*.sr.js'],
        browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
            screenshotFailures: false,
        },
    },
});
