import { describe, expect, test } from 'vitest';
import { findStory, mountStoryOf, type StoriesIndex } from '../src/mount.ts';
import type { Adapter, ProjectAnnotations } from '../src/types.ts';

const canvasElement = {} as HTMLElement;

function create(mounted: unknown[] = [], unmounted: unknown[] = []): ProjectAnnotations<string> {
    const adapter: Adapter<string> = {
        mount(result) {
            mounted.push(result);
            return () => {
                unmounted.push(result);
            };
        },
        toSource: (result) => `<${result} />`,
    };
    return { adapter };
}

function index(loads: string[] = []): StoriesIndex {
    return {
        entries: [
            {
                id: 'forms-input--docs',
                type: 'docs',
                title: 'Forms/Input',
                name: 'Docs',
                importPath: './a.mdx',
                tags: [],
            },
            {
                id: 'forms-input--with-label',
                type: 'story',
                title: 'Forms/Input',
                name: 'With label',
                importPath: './input.stories.ts',
                exportName: 'WithLabel',
                tags: [],
            },
        ],
        importers: {
            './input.stories.ts': async () => {
                loads.push('./input.stories.ts');
                return {
                    default: { title: 'Forms/Input' },
                    WithLabel: {
                        name: 'With label',
                        args: { label: 'Name' },
                        render: (args: { label: string }) => args.label,
                    },
                };
            },
        },
    };
}

describe('findStory', () => {
    test('imports the module of a story and composes it', async () => {
        const loads: string[] = [];
        const story = await findStory('forms-input--with-label', index(loads), create());
        expect(loads).toEqual(['./input.stories.ts']);
        expect(story?.name).toBe('With label');
        expect(story?.args).toEqual({ label: 'Name' });
    });

    test('is undefined for an unknown id, or the id of a docs page', async () => {
        expect(await findStory('forms-input--missing', index(), create())).toBeUndefined();
        expect(await findStory('forms-input--docs', index(), create())).toBeUndefined();
    });
});

describe('mountStoryOf', () => {
    test('renders the story with the adapter, gives its source and unmounts it', async () => {
        const mounted: unknown[] = [];
        const unmounted: unknown[] = [];
        const result = await mountStoryOf(
            'forms-input--with-label',
            canvasElement,
            index(),
            create(mounted, unmounted),
            {
                args: { label: 'Email' },
            }
        );
        expect(mounted).toEqual(['Email']);
        expect(result.source).toBe('<Email />');
        await result.unmount();
        expect(unmounted).toEqual(['Email']);
    });

    test('throws for an unknown story', async () => {
        await expect(mountStoryOf('forms-input--missing', canvasElement, index(), create())).rejects.toThrow(
            'Unknown story: forms-input--missing'
        );
    });
});
