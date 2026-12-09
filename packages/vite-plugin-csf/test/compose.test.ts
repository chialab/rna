import { describe, expect, test } from 'vitest';
import { composeStory, mergeParameters } from '../src/compose.ts';
import type { Adapter, ProjectAnnotations } from '../src/types.ts';

const canvasElement = {} as HTMLElement;

const create = (mounted: unknown[] = []): ProjectAnnotations<string> => {
    const adapter: Adapter<string> = {
        mount(result) {
            mounted.push(result);
        },
    };
    return { adapter, render: (args) => JSON.stringify(args) };
};

describe('composeStory', () => {
    test('merges annotations with the project < meta < story precedence', async () => {
        const mounted: unknown[] = [];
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
        expect(JSON.parse(mounted[0] as string)).toEqual({ a: 'meta', b: 'story', c: 'override' });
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
        const mounted: unknown[] = [];
        const wrap = (name: string) => (storyFn: () => string) => `${name}(${storyFn()})`;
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
        const calls: string[] = [];
        const project: ProjectAnnotations<string> = {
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
});

describe('mergeParameters', () => {
    test('merges plain objects and replaces arrays', () => {
        expect(mergeParameters({ a: { b: 1, c: [1] } }, { a: { c: [2] }, d: 1 })).toEqual({
            a: { b: 1, c: [2] },
            d: 1,
        });
    });
});
