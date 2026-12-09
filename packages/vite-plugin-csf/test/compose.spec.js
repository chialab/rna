import { describe, expect, test } from 'vitest';
import { composeStories, composeStory, isExportStory, mergeParameters } from '../lib/compose.js';

const canvasElement = {};

const create = (mounted = []) => {
    const adapter = {
        mount(result) {
            mounted.push(result);
        },
    };
    return { adapter, render: (args) => JSON.stringify(args) };
};

describe('composeStory', () => {
    test('merges annotations with the project < meta < story precedence', async () => {
        const mounted = [];
        const composed = composeStory(
            'MyStory',
            { args: { b: 'story' }, parameters: { layout: 'fullscreen', docs: { a: 1 } } },
            { title: 'Foo/Bar', args: { a: 'meta', b: 'meta' }, parameters: { docs: { b: 2 } } },
            { ...create(mounted), args: { a: 'project', c: 'project' } }
        );

        expect(composed.id).toBe('foo-bar--my-story');
        expect(composed.name).toBe('My Story');
        expect(composed.args).toEqual({ a: 'meta', b: 'story', c: 'project' });
        expect(composed.parameters).toEqual({ layout: 'fullscreen', docs: { a: 1, b: 2 } });

        await composed.run({ canvasElement, args: { c: 'override' } });
        expect(JSON.parse(mounted[0])).toEqual({ a: 'meta', b: 'story', c: 'override' });
    });

    test('inferred argTypes have the lowest precedence and control: false wins', () => {
        const composed = composeStory(
            'S',
            { argTypes: { size: { control: false } } },
            { title: 'T', component: 'dna-foo', argTypes: { align: { options: ['a'] } } },
            {
                ...create(),
                inferArgTypes: ({ component }) =>
                    component === 'dna-foo'
                        ? {
                              align: { options: ['x', 'y'], control: { type: 'select' } },
                              size: { control: { type: 'number' } },
                          }
                        : undefined,
            }
        );
        expect(composed.argTypes.align).toEqual({ options: ['a'], control: { type: 'select' } });
        expect(composed.argTypes.size).toEqual({ control: false });
    });

    test('story decorators are the innermost, project decorators the outermost', async () => {
        const mounted = [];
        const wrap = (name) => (storyFn) => `${name}(${storyFn()})`;
        const composed = composeStory(
            'S',
            { decorators: [wrap('story')] },
            { title: 'T', decorators: [wrap('meta')] },
            { ...create(mounted), decorators: [wrap('project')], render: () => 'render' }
        );
        await composed.run({ canvasElement });
        expect(mounted[0]).toBe('project(meta(story(render)))');
    });

    test('runs render, mount, play in order and unmounts on cleanup', async () => {
        const calls = [];
        const project = {
            adapter: {
                mount: () => {
                    calls.push('mount');
                    return () => calls.push('unmount');
                },
            },
            render: () => {
                calls.push('render');
                return '';
            },
        };
        const composed = composeStory(
            'S',
            {
                play: () => {
                    calls.push('play');
                },
            },
            { title: 'T' },
            project
        );
        const cleanup = await composed.run({ canvasElement, onRendered: () => calls.push('rendered') });
        await cleanup();
        expect(calls).toEqual(['render', 'mount', 'rendered', 'play', 'unmount']);
    });

    test('renders without mounting: the decorated result, its context and its source', () => {
        const mounted = [];
        const composed = composeStory(
            'S',
            { parameters: { label: 'story' }, decorators: [(storyFn) => `<div>${storyFn()}</div>`] },
            { title: 'T' },
            {
                adapter: { ...create(mounted).adapter, toSource: (result) => `source: ${result}` },
                render: (_args, { parameters }) => parameters.label,
            }
        );
        const { result, context, source } = composed.render({ viewMode: 'docs', args: { a: 1 } });
        expect(result).toBe('<div>story</div>');
        expect(source).toBe('source: <div>story</div>');
        expect(context).toMatchObject({ id: 't--s', viewMode: 'docs', args: { a: 1 }, globals: {} });
        expect(mounted).toEqual([]);
    });

    test('runs the cleanups registered by the decorators when the story unmounts or fails to mount', async () => {
        const calls = [];
        const decorator = (storyFn, context) => {
            context.onUnmount(() => calls.push('cleanup'));
            return storyFn();
        };
        const project = {
            adapter: {
                mount: (result) => {
                    if (result === 'fail') {
                        throw new Error('mount');
                    }
                    return () => calls.push('unmount');
                },
            },
            render: (args) => args.result,
            decorators: [decorator],
        };
        const composed = composeStory('S', {}, { title: 'T' }, project);
        const cleanup = await composed.run({ canvasElement, args: { result: 'ok' } });
        expect(calls).toEqual([]);
        await cleanup();
        expect(calls).toEqual(['unmount', 'cleanup']);

        await expect(composed.run({ canvasElement, args: { result: 'fail' } })).rejects.toThrow('mount');
        expect(calls).toEqual(['unmount', 'cleanup', 'cleanup']);
    });
});

describe('composeStories', () => {
    test('does not compose the meta exported by name too', () => {
        const meta = { title: 'T' };
        const stories = composeStories({ default: meta, meta, Story: {}, __helper: {} }, create());
        expect(Object.keys(stories)).toEqual(['Story']);
    });

    test('composes the stories allowed by includeStories and excludeStories', () => {
        const module = (meta) => ({ default: { title: 'T', ...meta }, Story: {}, helper: {}, itemsData: [] });
        expect(Object.keys(composeStories(module({}), create()))).toEqual(['Story', 'helper', 'itemsData']);
        expect(Object.keys(composeStories(module({ excludeStories: ['helper'] }), create()))).toEqual([
            'Story',
            'itemsData',
        ]);
        expect(Object.keys(composeStories(module({ excludeStories: /Data$/ }), create()))).toEqual(['Story', 'helper']);
        expect(Object.keys(composeStories(module({ includeStories: /^[A-Z]/ }), create()))).toEqual(['Story']);
        expect(Object.keys(composeStories(module({ includeStories: ['helper'] }), create()))).toEqual(['helper']);
    });

    test('sorts the stories by __namedExportsOrder', () => {
        const stories = composeStories(
            { default: { title: 'T' }, A: {}, B: {}, C: {}, __namedExportsOrder: ['C', 'A'] },
            create()
        );
        expect(Object.keys(stories)).toEqual(['C', 'A', 'B']);
    });
});

describe('isExportStory', () => {
    test('follows includeStories and excludeStories, never the default and __ exports', () => {
        expect(isExportStory('Story', {})).toBe(true);
        expect(isExportStory('default', {})).toBe(false);
        expect(isExportStory('__namedExportsOrder', {})).toBe(false);
        expect(isExportStory('Story', { includeStories: ['Story'], excludeStories: ['Story'] })).toBe(false);
        expect(isExportStory('Story', { includeStories: /^S/g })).toBe(true);
        expect(isExportStory('Story', { includeStories: /^S/g })).toBe(true);
    });
});

describe('mergeParameters', () => {
    test('merges plain objects and replaces arrays', () => {
        expect(mergeParameters({ a: { b: 1, c: [1] } }, { a: { c: [2] }, d: 1 })).toEqual({
            a: { b: 1, c: [2] },
            d: 1,
        });
    });
});
