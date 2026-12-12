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
 * @param {string[]} [include] The globs of the stories modules to run, instead of the ones of the fixture.
 * @param {boolean} [project] The project annotations come from the `project` option, not from the plugin of
 * `@chialab/vite-plugin-csf`.
 */
async function run(update, include, project = false) {
    process.env.CSF_VISUAL_REGRESSION_SCREENSHOTS = screenshots;
    if (project) {
        process.env.CSF_VISUAL_REGRESSION_PROJECT = '1';
    } else {
        delete process.env.CSF_VISUAL_REGRESSION_PROJECT;
    }
    if (include) {
        process.env.CSF_VISUAL_REGRESSION_INCLUDE = include.join(',');
    } else {
        delete process.env.CSF_VISUAL_REGRESSION_INCLUDE;
    }
    const vitest = await createVitest('test', {
        root,
        config: join(root, 'vitest.config.js'),
        watch: false,
        update,
        reporters: [],
    });
    try {
        await vitest.start();
        const modules = vitest.state.getTestModules().sort((a, b) => a.moduleId.localeCompare(b.moduleId));
        return {
            errors: vitest.state.getUnhandledErrors(),
            modules: modules.map((module) => ({
                name: module.moduleId.split('/').pop(),
                state: module.state(),
                errors: module
                    .errors()
                    .map((error) => [error.message, error.cause?.message].filter(Boolean).join(': ')),
            })),
            tests: modules
                .flatMap((module) => [...module.children.allTests()])
                .map((test) => ({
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
            // The stories of CSF 4, composed with the preview of their meta (the factory.stories.js module); the exports of
            // a module come in alphabetical order.
            { name: 'fixture-factory > Big', state: 'passed', errors: undefined },
            { name: 'fixture-factory > Custom label', state: 'passed', errors: undefined },
            { name: 'fixture-factory > Default', state: 'passed', errors: undefined },
            { name: 'fixture-factory > Variant', state: 'passed', errors: undefined },
            // The stories of CSF 3 (the label.stories.js module), composed with the project.
            { name: 'fixture-label > Big', state: 'passed', errors: undefined },
            { name: 'fixture-label > Custom label', state: 'passed', errors: undefined },
            { name: 'fixture-label > Default', state: 'passed', errors: undefined },
        ]);
        expect(readdirSync(screenshots).filter((file) => file.endsWith('.png'))).toHaveLength(7);

        // The same screenshots, against the references.
        const second = await run(false);
        expect(second.tests.map((test) => test.state)).toEqual(Array(7).fill('passed'));
    }, 120000);

    test('transforms only the stories modules of the index of the plugin of @chialab/vite-plugin-csf', async () => {
        // A stories module out of the index: Vitest runs it, but it has no suite. With the default `include` it has one.
        const { modules } = await run(false, ['outside/*.stories.js']);
        expect(modules).toEqual([
            {
                name: 'outside.stories.js',
                state: 'failed',
                errors: [expect.stringContaining('No test suite found in file')],
            },
        ]);
        const included = await run(true, ['outside/*.stories.js'], true);
        expect(included.tests).toEqual([{ name: 'fixture-outside > Default', state: 'passed', errors: undefined }]);
    }, 120000);

    test('renders the same stories with the project annotations of the project option', async () => {
        const { errors, tests } = await run(false, undefined, true);
        expect(errors).toEqual([]);
        expect(tests.map((test) => [test.name, test.state])).toEqual([
            ['fixture-factory > Big', 'passed'],
            ['fixture-factory > Custom label', 'passed'],
            ['fixture-factory > Default', 'passed'],
            ['fixture-factory > Variant', 'passed'],
            ['fixture-label > Big', 'passed'],
            ['fixture-label > Custom label', 'passed'],
            ['fixture-label > Default', 'passed'],
        ]);
    }, 120000);

    test('fails the module of stories that are CSF 3 and CSF 4 at once, or that have no test', async () => {
        // With the `project` option: the index of the plugin of `@chialab/vite-plugin-csf` leaves these modules out.
        const { modules, tests } = await run(false, ['broken/*.stories.js'], true);
        expect(tests).toEqual([]);
        expect(modules).toEqual([
            {
                name: 'mixed.stories.js',
                state: 'failed',
                errors: [expect.stringContaining('CSF 3 or CSF 4, not both')],
            },
            {
                name: 'unknown.stories.js',
                state: 'failed',
                errors: [expect.stringContaining('No test found in suite')],
            },
        ]);
    }, 120000);
});
