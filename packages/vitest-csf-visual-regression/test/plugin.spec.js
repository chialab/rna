import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createVitest } from 'vitest/node';

const root = fileURLToPath(new URL('./fixture', import.meta.url));
// In the fixture: the browser mode writes only in the allowed directories (on Windows the temporary one is often on
// another drive).
const screenshots = mkdtempSync(join(root, '.tmp-'));

/**
 * Run the visual tests of the fixture in Chromium.
 * @param {boolean} update Write the reference screenshots.
 */
async function run(update) {
    process.env.CSF_VISUAL_REGRESSION_SCREENSHOTS = screenshots;
    const vitest = await createVitest('test', {
        root,
        config: join(root, 'vitest.config.js'),
        watch: false,
        update,
        reporters: [],
    });
    try {
        await vitest.start();
        const module = vitest.state.getTestModules()[0];
        return {
            errors: vitest.state.getUnhandledErrors(),
            tests: [...(module?.children.allTests() ?? [])].map((test) => ({
                name: test.fullName,
                state: test.result().state,
                errors: test.result().errors?.map((error) => error.message),
            })),
        };
    } finally {
        await vitest.close();
    }
}

describe('csfVisualRegressionPlugin with a project of @chialab/vite-plugin-csf', () => {
    afterAll(() => rmSync(screenshots, { recursive: true, force: true }));

    test('renders the composed stories and matches their screenshots', async () => {
        const first = await run(true);
        expect(first.errors).toEqual([]);
        expect(first.tests).toEqual([
            // The exports of a module come in alphabetical order.
            { name: 'fixture-label > Big', state: 'passed', errors: undefined },
            { name: 'fixture-label > Custom label', state: 'passed', errors: undefined },
            { name: 'fixture-label > Default', state: 'passed', errors: undefined },
        ]);
        expect(readdirSync(screenshots).filter((file) => file.endsWith('.png'))).toHaveLength(3);

        // The same screenshots, against the references.
        const second = await run(false);
        expect(second.tests.map((test) => test.state)).toEqual(['passed', 'passed', 'passed']);
    }, 120000);
});
