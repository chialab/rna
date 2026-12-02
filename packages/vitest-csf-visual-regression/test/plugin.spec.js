import { parseAst } from 'vite';
import { describe, expect, test } from 'vitest';
import csfVisualRegressionPlugin from '../lib/index.js';

/**
 * @param {Record<string, unknown>} [options]
 */
function createPlugin(options = {}) {
    return /** @type {any} */ (csfVisualRegressionPlugin({ framework: '@chialab/storybook-dna', ...options }));
}

/**
 * @param {string} source
 * @param {Record<string, unknown>} [options]
 */
function transform(source, options) {
    return createPlugin(options).transform(source, '/project/src/button.stories.ts');
}

describe('plugin', () => {
    test('runs only in test mode', () => {
        const plugin = createPlugin();
        expect(plugin.apply({}, { mode: 'test' })).toBe(true);
        expect(plugin.apply({}, { mode: 'development' })).toBe(false);
    });

    test('adds the framework and the client to the optimized dependencies', () => {
        const config = createPlugin({ previewFile: '/project/.storybook/preview.ts' }).config({});

        expect(config.optimizeDeps.include).toEqual(
            expect.arrayContaining([
                '@chialab/vitest-csf-visual-regression/client',
                'storybook/internal/csf',
                '@chialab/storybook-dna',
            ])
        );
        expect(config.optimizeDeps.entries).toEqual(['/project/.storybook/preview.ts']);
        expect(Object.keys(config.test.browser.commands)).toEqual([
            '_csfVisualRegressionWaitLoad',
            '_csfVisualRegressionSetSize',
        ]);
    });

    test('ignores files that are not stories', () => {
        expect(createPlugin().transform('export default {}', '/project/src/button.ts')).toBeNull();
    });
});

describe('transform', () => {
    const result = transform('export default {};\nexport const Default = {};\n');
    const code = /** @type {string} */ (result.code);

    test('keeps the original source and appends the in-source tests', () => {
        expect(code.startsWith('export default {};\nexport const Default = {};')).toBe(true);
        expect(code).toContain('import.meta.vitest');
        expect(code).toContain("await import('./button.stories.ts')");
        expect(code).toContain("await import('@chialab/storybook-dna')");
    });

    test('generates valid code', () => {
        expect(() => parseAst(code)).not.toThrow();
    });

    test('composes CSF 3 stories with their meta and runs them', () => {
        expect(code).toContain('composeStory(story, stories.default ?? {}, undefined, storyName)');
        expect(code).toContain('await composed.run({ canvasElement });');
        expect(code).not.toContain('renderStory');
    });

    test('supports CSF Factories stories, already composed by `meta.story()`', () => {
        expect(code).toContain("await import('storybook/internal/csf')");
        expect(code).toContain('const isFactory = isStory(exported);');
        expect(code).toContain('const story = isFactory ? exported.input : exported;');
        expect(code).toContain('const composed = isFactory ? exported :');
        expect(code).toContain('isMeta(stories.default) ? stories.default.input : stories.default');
        expect(code).toContain('test(story.name ?? storyName');
    });

    test('skips the tests attached to stories with `story.test()`', () => {
        expect(code).toContain("exported.input?.tags?.includes('test-fn')");
    });

    test('does not bind a CSF Factories preview as project annotations', () => {
        const withPreview = /** @type {string} */ (
            transform('export default {};', { previewFile: '/project/.storybook/preview.ts' }).code
        );

        expect(withPreview).toContain("await import('/project/.storybook/preview.ts')");
        expect(withPreview).toContain('!isPreview(previewAnnotations.default)');
        expect(() => parseAst(withPreview)).not.toThrow();
    });
});
