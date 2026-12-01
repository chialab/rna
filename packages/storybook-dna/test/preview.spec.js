import { describe, expect, test } from 'vitest';
import { __definePreview } from '../lib/preview.js';

describe('definePreview (CSF Factories)', () => {
    test('creates a preview with the DNA annotations', () => {
        const preview = __definePreview({ addons: [], parameters: { layout: 'centered' } });

        expect(preview.composed.parameters?.layout).toBe('centered');
        expect(preview.composed.parameters?.renderer).toBe('dna');
        expect(typeof preview.composed.render).toBe('function');
        expect(typeof preview.composed.renderToCanvas).toBe('function');
    });

    test('creates meta and stories', () => {
        const preview = __definePreview({ addons: [] });
        const meta = preview.meta({ component: /** @type {never} */ ('x-foo'), args: { label: 'Hello' } });
        const story = meta.story({ args: { label: 'World' } });

        expect(meta.input.component).toBe('x-foo');
        expect(story.input.args).toEqual({ label: 'World' });
    });
});
