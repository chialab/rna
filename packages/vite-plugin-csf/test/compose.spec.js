import { describe, expect, test } from 'vitest';
import {
    combineTags,
    composeFactoryStory,
    composeStories,
    composeStory,
    isExportStory,
    mergeParameters,
    metaOf,
} from '../lib/compose.js';
import { definePreview } from '../lib/factories.js';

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

    test('gives the decorators and the render one context, with the args of the updates merged', async () => {
        const seen = [];
        const composed = composeStory(
            'S',
            {
                decorators: [
                    (storyFn, context) => {
                        seen.push(['inner', context.args, context.viewMode]);
                        // The second call keeps the update of the outer decorator.
                        storyFn();
                        return storyFn({ args: { c: 3 } });
                    },
                ],
            },
            {
                title: 'T',
                args: { a: 1, b: 2 },
                decorators: [(storyFn) => storyFn({ args: { a: 9 }, viewMode: 'docs' })],
            },
            {
                ...create(),
                render: (args, context) => {
                    seen.push(['render', args, context.viewMode]);
                    return '';
                },
            }
        );
        await composed.run({ canvasElement });
        expect(seen).toEqual([
            ['inner', { a: 9, b: 2 }, 'docs'],
            ['render', { a: 9, b: 2 }, 'docs'],
            ['render', { a: 9, b: 2, c: 3 }, 'docs'],
        ]);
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

    test('updates the args in place with the update of the adapter, without play', async () => {
        const calls = [];
        const project = {
            adapter: {
                mount: (result) => {
                    calls.push(`mount ${result}`);
                    return () => calls.push('unmount');
                },
                update: (result, _canvas, context) => calls.push(`update ${result} ${context.args.label}`),
            },
            render: (args) => args.label,
        };
        const composed = composeStory(
            'S',
            { args: { label: 'a', size: 1 }, play: () => calls.push('play') },
            { title: 'T' },
            project
        );
        const rendered = [];
        const run = await composed.run({ canvasElement, onRendered: ({ args }) => rendered.push(args) });
        await run.update({ label: 'b' });
        await run();
        expect(calls).toEqual(['mount a', 'play', 'update b b', 'unmount']);
        expect(rendered).toEqual([
            { label: 'a', size: 1 },
            { label: 'b', size: 1 },
        ]);
    });

    test('without the update of the adapter, the story is mounted again, without play', async () => {
        const calls = [];
        let count = 0;
        const project = {
            adapter: {
                mount: (result) => {
                    const mount = ++count;
                    calls.push(`mount ${result}`);
                    return () => calls.push(`unmount ${mount}`);
                },
            },
            render: (args) => args.label,
        };
        const composed = composeStory(
            'S',
            { args: { label: 'a' }, play: () => calls.push('play') },
            { title: 'T' },
            project
        );
        const run = await composed.run({ canvasElement });
        await run.update({ label: 'b' });
        await run();
        expect(calls).toEqual(['mount a', 'play', 'unmount 1', 'mount b', 'unmount 2']);
    });

    test('cleans up what the previous render registered when the args are updated', async () => {
        const calls = [];
        const decorator = (storyFn, context) => {
            context.onUnmount(() => calls.push(`cleanup ${context.args.label}`));
            return storyFn();
        };
        const project = {
            adapter: {
                mount: () => () => calls.push('unmount'),
                update: (result) => calls.push(`update ${result}`),
            },
            render: (args) => args.label,
            decorators: [decorator],
        };
        const composed = composeStory('S', { args: { label: 'a' } }, { title: 'T' }, project);
        const run = await composed.run({ canvasElement });
        await run.update({ label: 'b' });
        expect(calls).toEqual(['update b', 'cleanup a']);
        await run();
        expect(calls).toEqual(['update b', 'cleanup a', 'unmount', 'cleanup b']);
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

describe('combineTags', () => {
    test('removes the tags negated after them, and the negations', () => {
        expect(combineTags(['dev', 'test'], ['beta', '!test'], ['!beta', 'new', 'dev'])).toEqual(['dev', 'new']);
        expect(combineTags(['!a'], undefined, ['a'])).toEqual(['a']);
    });

    test('are the tags of a composed story', () => {
        const composed = composeStory(
            'S',
            { tags: ['!autodocs'] },
            { title: 'T', tags: ['autodocs'] },
            {
                ...create(),
                tags: ['dev'],
            }
        );
        expect(composed.tags).toEqual(['dev']);
    });
});

describe('composeStory without an adapter', () => {
    test('composes the story, and tells why it cannot be rendered', async () => {
        const composed = composeStory('S', { args: { a: 1 } }, { title: 'T' }, {});
        expect(composed.args).toEqual({ a: 1 });
        await expect(composed.run({ canvasElement })).rejects.toThrow('the project annotations have no adapter');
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

describe('composeStories of CSF 4', () => {
    const adapter = { mount() {} };
    const preview = definePreview({ adapter, args: { a: 'preview', c: 'preview' }, tags: ['dev'] });
    const meta = preview.meta({ title: 'Foo/Bar', args: { a: 'meta', b: 'meta' } });
    const project = { adapter: { mount() {} }, args: { a: 'project' } };

    test('composes the stories with the annotations of their preview, not with the project', () => {
        const module = {
            Primary: meta.story({ args: { b: 'story' }, render: (args) => JSON.stringify(args) }),
            Secondary: meta.story({ name: 'Second' }),
        };
        const stories = composeStories(module, project);

        expect(Object.keys(stories)).toEqual(['Primary', 'Secondary']);
        expect(stories.Primary.id).toBe('foo-bar--primary');
        expect(stories.Primary.args).toEqual({ a: 'meta', b: 'story', c: 'preview' });
        expect(stories.Primary.tags).toEqual(['dev']);
        expect(stories.Secondary.name).toBe('Second');
        expect(stories.Primary.story).toBe(module.Primary.input);
    });

    test('runs the story with the adapter of the preview', async () => {
        const mounted = [];
        const own = definePreview({
            adapter: { mount: (result) => mounted.push(result), render: () => 'default' },
        });
        const stories = composeStories({ Story: own.meta({ title: 'A/B' }).story() }, {});
        await stories.Story.run({ canvasElement: {} });
        expect(mounted).toEqual(['default']);
    });

    test('the stories are the ones created from the meta: the other exports are not', () => {
        const module = {
            meta,
            Story: meta.story({}),
            items: ['a', 'b'],
            helper() {},
            __namedExportsOrder: ['Story'],
        };
        expect(Object.keys(composeStories(module, project))).toEqual(['Story']);
    });

    test('sorts and filters the stories by the meta, as the index does', () => {
        const filtered = preview.meta({ title: 'A/B', excludeStories: ['Hidden'] });
        const module = {
            A: filtered.story({}),
            Hidden: filtered.story({}),
            B: filtered.story({}),
            C: filtered.story({}),
            __namedExportsOrder: ['C', 'A'],
        };
        expect(Object.keys(composeStories(module, project))).toEqual(['C', 'A', 'B']);
    });

    test('composes the stories that extend others', () => {
        const Base = meta.story({ args: { b: 'base' }, tags: ['stable'] });
        const stories = composeStories(
            { Base, Wide: Base.extend({ args: { d: 'wide' }, tags: ['!stable'] }) },
            project
        );

        expect(stories.Wide.args).toEqual({ a: 'meta', b: 'base', c: 'preview', d: 'wide' });
        expect(stories.Wide.tags).toEqual(['dev']);
        expect(stories.Wide.name).toBe('Wide');
    });

    test('a story that extends one of another module belongs to the meta of its own module', () => {
        const other = preview.meta({ title: 'Other/Meta' });
        const Remote = other.story({ args: { r: 1 } });
        const stories = composeStories(
            { Local: meta.story({}), Extended: Remote.extend({ args: { e: 1 } }), Also: meta.story({}) },
            project
        );

        expect(stories.Extended.id).toBe('foo-bar--extended');
        expect(stories.Extended.args).toEqual({ a: 'meta', b: 'meta', c: 'preview', r: 1, e: 1 });
    });

    test('is an error to have a default export and stories created with meta.story()', () => {
        expect(() => composeStories({ default: { title: 'A/B' }, Story: meta.story({}) }, project)).toThrow(
            /CSF 3 or CSF 4, not both/
        );
    });

    test('a module without stories has none', () => {
        expect(composeStories({ meta, items: [] }, project)).toEqual({});
        expect(composeStories({}, project)).toEqual({});
    });

    test('transformProject changes the annotations of the stories of both formats, once for each of them', () => {
        const calls = [];
        const transformProject = (annotations) => {
            calls.push(annotations);
            return { ...annotations, args: { ...annotations.args, t: 'transformed' } };
        };

        const factories = composeStories({ One: meta.story({}), Two: meta.story({}) }, project, { transformProject });
        expect(factories.One.args).toEqual({ a: 'meta', b: 'meta', c: 'preview', t: 'transformed' });
        expect(calls).toEqual([preview.input]);

        calls.length = 0;
        const classic = composeStories({ default: { title: 'A/B' }, One: {}, Two: {} }, project, {
            transformProject,
        });
        expect(classic.Two.args).toEqual({ a: 'project', t: 'transformed' });
        expect(calls).toEqual([project]);
    });
});

describe('composeFactoryStory', () => {
    test('composes a story with its meta and its preview', () => {
        const preview = definePreview({ adapter: { mount() {} }, args: { a: 'preview' } });
        const story = preview.meta({ title: 'Foo/Bar', args: { b: 'meta' } }).story({ args: { c: 'story' } });
        const composed = composeFactoryStory('MyStory', story);

        expect(composed.id).toBe('foo-bar--my-story');
        expect(composed.args).toEqual({ a: 'preview', b: 'meta', c: 'story' });
        expect(
            composeFactoryStory('MyStory', story, { transformProject: (project) => ({ ...project, args: { z: 1 } }) })
                .args
        ).toEqual({ z: 1, b: 'meta', c: 'story' });
    });
});

describe('metaOf', () => {
    test('is the default export of CSF 3, the meta of the stories of CSF 4', () => {
        const preview = definePreview({ adapter: { mount() {} } });
        const meta = preview.meta({ title: 'A/B', component: 'x-foo' });

        expect(metaOf({ default: { title: 'C/D' }, Story: {} })).toEqual({ title: 'C/D' });
        expect(metaOf({ Story: meta.story({}), other: 1 })).toBe(meta.input);
        expect(metaOf({ items: [] })).toBeUndefined();
    });
});
