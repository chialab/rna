import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fillTemplate, stripHoles } from 'storybook/internal/docs-tools/snippets';
import { describe, expect, test, vi } from 'vitest';
import { buildDocgenPayload } from '../lib/docgen/build-docgen.js';
import { firstMatch } from '../lib/docgen/manifest-manager.js';
import { SourceManager } from '../lib/docgen/source-manager.js';
import { buildStoryDocsPayload } from '../lib/docgen/story-docs.js';
import { printHole } from '../lib/docs/print-hole.js';

vi.mock('storybook/internal/node-logger', () => ({ logger: { warn: vi.fn(), debug: vi.fn() } }));

const projectDir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'project');
const resolver = firstMatch([new SourceManager(join(projectDir, '.storybook', 'preview.ts'))]);

/**
 * @param {string} file
 * @param {string} title
 */
const entry = (file, title) =>
    /** @type {any} */ ({
        type: 'story',
        id: `${title.toLowerCase()}--default`,
        name: 'Default',
        title,
        importPath: join(projectDir, 'src', file),
        tags: [],
    });

/**
 * @param {string} file
 * @param {string} title
 */
const storyDocs = async (file, title) =>
    /** @type {any} */ (
        await buildStoryDocsPayload(
            { entry: entry(file, title) },
            { getDocgenPayload: async () => buildDocgenPayload({ entry: entry(file, title) }, { resolver }) }
        )
    );

describe('buildStoryDocsPayload', () => {
    test('prints the element created by the default render, with the attributes of the args', async () => {
        const { stories, name } = await storyDocs('button.stories.ts', 'Button');

        expect(name).toBe('my-button');
        expect(stories['button--default']).toMatchObject({
            id: 'button--default',
            name: 'Default',
            snippet: '<my-button label-text="Hello"></my-button>',
            description: 'The default.',
        });
        // `false` and default values are not printed.
        expect(stories['button--disabled'].snippet).toBe(
            '<my-button label-text="Hello" disabled size="s"></my-button>'
        );
    });

    test('prints a template render as HTML, filling in the args written as literals', async () => {
        const { stories } = await storyDocs('button.stories.ts', 'Button');

        expect(stories['button--custom']).toMatchObject({
            // biome-ignore lint/suspicious/noTemplateCurlyInString: the snippet keeps the interpolation it could not resolve.
            snippet: '<my-button label-text="Hello" data-x=${args.unknown}>Text</my-button>',
            warning: expect.stringContaining('args.unknown'),
        });
    });

    test('writes templates that follow the controls', async () => {
        const { stories } = await storyDocs('button.stories.ts', 'Button');

        for (const id of ['button--default', 'button--disabled', 'button--custom']) {
            expect(stripHoles(stories[id].template)).toBe(stories[id].snippet);
        }
        // Args that the story does not set get a hole too, so a control can add them.
        expect(
            fillTemplate(stories['button--default'].template, { args: { label: 'Bye', disabled: true } }, printHole)
        ).toBe('<my-button label-text="Bye" disabled></my-button>');
        expect(
            fillTemplate(stories['button--disabled'].template, { args: {}, unset: ['size', 'disabled'] }, printHole)
        ).toBe('<my-button label-text="Hello"></my-button>');
        expect(
            fillTemplate(stories['button--custom'].template, { args: { label: 'Bye', unknown: 'x' } }, printHole)
        ).toBe('<my-button label-text="Bye" data-x="x">Text</my-button>');
    });

    test('writes no template for authored code', async () => {
        const { stories } = await storyDocs('button.stories.ts', 'Button');
        expect(stories['button--code'].template).toBeUndefined();
    });

    test('uses `parameters.docs.source.code` when it is set', async () => {
        const { stories } = await storyDocs('button.stories.ts', 'Button');
        expect(stories['button--code'].snippet).toBe('<my-button></my-button>');
    });

    test('supports CSF Factories stories', async () => {
        const { stories } = await storyDocs('factory.stories.ts', 'Factory');
        expect(stories['factory--a'].snippet).toBe('<my-button label-text="Factory"></my-button>');
    });

    test('prints the render of story files without a component', async () => {
        const { stories, name } = await storyDocs('no-component.stories.ts', 'No component');

        expect(name).toBe('No component');
        expect(stories['no-component--plain'].snippet).toBe('<p>Plain</p>');
    });
});
