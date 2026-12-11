import { describe, expect, test } from 'vitest';
import { composeStory } from '../lib/compose.js';
import { definePreview, FACTORY_KIND, isMeta, isPreview, isStory } from '../lib/factories.js';

const adapter = {
    mount() {},
    render: (args) => JSON.stringify(args),
};

describe('definePreview', () => {
    test('creates a preview with its annotations', () => {
        const annotations = { adapter, tags: ['stable'] };
        const preview = definePreview(annotations);

        expect(isPreview(preview)).toBe(true);
        expect(isMeta(preview)).toBe(false);
        expect(isStory(preview)).toBe(false);
        expect(preview.input).toBe(annotations);
    });

    test('rejects annotations that are not an object', () => {
        expect(() => definePreview(undefined)).toThrow(TypeError);
        expect(() => definePreview(null)).toThrow(TypeError);
        expect(() => definePreview([])).toThrow(TypeError);
    });
});

describe('preview.meta', () => {
    test('creates a meta that knows its preview', () => {
        const preview = definePreview({ adapter });
        const input = { title: 'Interaction/Button', component: 'dna-button' };
        const meta = preview.meta(input);

        expect(isMeta(meta)).toBe(true);
        expect(isPreview(meta)).toBe(false);
        expect(meta.input).toBe(input);
        expect(meta.preview).toBe(preview);
    });

    test('rejects annotations that are not an object', () => {
        const preview = definePreview({ adapter });
        expect(() => preview.meta()).toThrow(TypeError);
        expect(() => preview.meta('Interaction/Button')).toThrow(TypeError);
        expect(() => preview.meta([])).toThrow(TypeError);
    });
});

describe('meta.story', () => {
    const meta = definePreview({ adapter }).meta({ title: 'Foo' });

    test('creates a story that knows its meta', () => {
        const input = { args: { label: 'Hello' } };
        const story = meta.story(input);

        expect(isStory(story)).toBe(true);
        expect(isMeta(story)).toBe(false);
        expect(story.input).toBe(input);
        expect(story.meta).toBe(meta);
    });

    test('a story without annotations is an empty story', () => {
        expect(meta.story().input).toEqual({});
    });

    test('a function is the render of the story', () => {
        const render = (args) => args.label;
        expect(meta.story(render).input).toEqual({ render });
    });

    test('rejects annotations that are not an object or a function', () => {
        expect(() => meta.story('Primary')).toThrow(TypeError);
        expect(() => meta.story(null)).toThrow(TypeError);
        expect(() => meta.story([])).toThrow(TypeError);
    });
});

describe('story.extend', () => {
    const meta = definePreview({ adapter }).meta({ title: 'Foo' });
    const outer = (storyFn) => storyFn();
    const inner = (storyFn) => storyFn();

    test('creates a story of the same meta, without changing the one it extends', () => {
        const base = meta.story({ name: 'Base', args: { a: 1 } });
        const extended = base.extend({ args: { b: 2 } });

        expect(isStory(extended)).toBe(true);
        expect(extended).not.toBe(base);
        expect(extended.meta).toBe(meta);
        expect(base.input).toEqual({ name: 'Base', args: { a: 1 } });
    });

    test('merges args, argTypes and parameters', () => {
        const extended = meta
            .story({
                args: { a: 1, b: 1 },
                argTypes: { size: { control: 'select', options: ['s'] } },
                parameters: { docs: { a: 1 }, layout: 'padded' },
            })
            .extend({
                args: { b: 2 },
                argTypes: { size: { options: ['s', 'm'] }, align: { control: false } },
                parameters: { docs: { b: 2 }, layout: 'fullscreen' },
            });

        expect(extended.input.args).toEqual({ a: 1, b: 2 });
        expect(extended.input.argTypes).toEqual({
            size: { control: 'select', options: ['s', 'm'] },
            align: { control: false },
        });
        expect(extended.input.parameters).toEqual({ docs: { a: 1, b: 2 }, layout: 'fullscreen' });
    });

    test('concatenates decorators, the ones of the extension are the outer ones, and tags', () => {
        const extended = meta.story({ decorators: [inner], tags: ['stable', 'new'] }).extend({
            decorators: [outer],
            tags: ['!new', 'beta'],
        });

        expect(extended.input.decorators).toEqual([inner, outer]);
        expect(extended.input.tags).toEqual(['stable', 'new', '!new', 'beta']);
    });

    test('replaces render and play, and keeps the other annotations', () => {
        const play = () => {};
        const extended = meta
            .story({ render: () => 'base', play: () => {}, visualRegression: { width: 100 } })
            .extend({ render: () => 'extended', play });

        expect(extended.input.render()).toBe('extended');
        expect(extended.input.play).toBe(play);
        expect(extended.input.visualRegression).toEqual({ width: 100 });
    });

    test('does not inherit the name, unless the extension gives one', () => {
        const base = meta.story({ name: 'Base' });

        expect('name' in base.extend({ args: { a: 1 } }).input).toBe(false);
        expect(base.extend({ name: 'Other' }).input.name).toBe('Other');
    });

    test('accepts a render function and no annotations', () => {
        const base = meta.story({ args: { a: 1 }, render: () => 'base' });
        const render = () => 'extended';

        expect(base.extend(render).input).toEqual({ args: { a: 1 }, render });
        expect(base.extend().input).toEqual(base.input);
        expect(() => base.extend('Other')).toThrow(TypeError);
    });

    test('can be extended again', () => {
        const story = meta
            .story({ args: { a: 1 } })
            .extend({ args: { b: 2 } })
            .extend({ args: { c: 3 } });
        expect(story.input.args).toEqual({ a: 1, b: 2, c: 3 });
        expect(story.meta).toBe(meta);
    });
});

describe('kinds', () => {
    test('are marked with a symbol of the global registry', () => {
        expect(FACTORY_KIND).toBe(Symbol.for('@chialab/vite-plugin-csf/kind'));
    });

    test('are recognized in the objects of another copy of the package', () => {
        expect(isPreview({ [FACTORY_KIND]: 'preview' })).toBe(true);
        expect(isMeta({ [Symbol.for('@chialab/vite-plugin-csf/kind')]: 'meta' })).toBe(true);
        expect(isStory({ [Symbol.for('@chialab/vite-plugin-csf/kind')]: 'story' })).toBe(true);
    });

    test('are not found in anything else', () => {
        // The annotations of CSF 3 and values that are not objects.
        for (const value of [
            { title: 'Foo' },
            { args: {} },
            { kind: 'story' },
            null,
            undefined,
            'story',
            1,
            () => {},
        ]) {
            expect(isPreview(value)).toBe(false);
            expect(isMeta(value)).toBe(false);
            expect(isStory(value)).toBe(false);
        }
    });

    test('do not show up when the exports of a module are enumerated', () => {
        const story = definePreview({ adapter }).meta({ title: 'Foo' }).story({});
        expect(Object.keys(story)).toEqual(['input', 'meta', 'extend']);
    });
});

describe('composition', () => {
    test('the annotations of the objects compose as the ones of CSF 3', async () => {
        const preview = definePreview({ adapter, args: { a: 'preview', c: 'preview' } });
        const meta = preview.meta({ title: 'Foo/Bar', args: { a: 'meta', b: 'meta' } });
        const story = meta.story({ args: { b: 'story' } }).extend({ args: { d: 'extension' } });
        const mounted = [];

        const composed = composeStory('MyStory', story.input, story.meta.input, {
            ...story.meta.preview.input,
            adapter: { ...adapter, mount: (result) => mounted.push(result) },
        });
        await composed.run({ canvasElement: {} });

        expect(composed.id).toBe('foo-bar--my-story');
        expect(JSON.parse(mounted[0])).toEqual({ a: 'meta', b: 'story', c: 'preview', d: 'extension' });
    });
});
