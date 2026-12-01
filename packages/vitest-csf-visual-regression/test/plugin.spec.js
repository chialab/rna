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
            expect.arrayContaining(['@chialab/vitest-csf-visual-regression/client', '@chialab/storybook-dna'])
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

    test('supports CSF 3 stories, rendered with `renderStory`', () => {
        expect(code).toContain("typeof story.render !== 'function'");
        expect(code).toContain('await renderStory(story, canvasElement);');
    });

    test('supports CSF Factories stories, rendered with `story.run()`', () => {
        expect(code).toContain("exported._tag === 'Story'");
        expect(code).toContain('const story = isFactory ? exported.input : exported;');
        expect(code).toContain('await exported.run({ canvasElement });');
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
        expect(withPreview).toContain("previewAnnotations.default?._tag !== 'Preview'");
        expect(() => parseAst(withPreview)).not.toThrow();
    });
});
