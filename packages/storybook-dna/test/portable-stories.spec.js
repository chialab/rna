// @vitest-environment jsdom
import { Component, define, h, render } from '@chialab/dna';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { composeStories, composeStory, renderStory, setProjectAnnotations } from '../lib/portable-stories.js';

beforeAll(() => {
    class TestElement extends Component {
        static get properties() {
            return { label: String };
        }

        render() {
            return h('b', {}, this.label);
        }
    }
    define('test-portable', TestElement);
});

/** @type {HTMLElement} */
let canvas;
function createCanvas() {
    canvas = document.createElement('div');
    document.body.append(canvas);

    return canvas;
}

afterEach(() => canvas?.remove());

const meta = { title: 'Portable', component: 'test-portable', args: { label: 'meta' } };

describe('setProjectAnnotations', () => {
    test('returns the normalized annotations, including the DNA ones', () => {
        const annotations = setProjectAnnotations([{ parameters: { custom: true } }]);

        expect(annotations.parameters).toMatchObject({ custom: true, renderer: 'dna' });
        expect(typeof annotations.render).toBe('function');
        expect(typeof annotations.renderToCanvas).toBe('function');
    });
});

describe('composeStory', () => {
    test('composes args from meta and story', () => {
        const Story = composeStory({ args: { label: 'story' } }, meta);

        expect(Story.args).toEqual({ label: 'story' });
        expect(Story.parameters.renderer).toBe('dna');
    });

    test('applies the project annotations', () => {
        const Story = composeStory({}, meta, { parameters: { custom: 'yes' } });

        expect(Story.parameters.custom).toBe('yes');
    });

    test('is callable and returns a template that DNA can render', () => {
        const Story = composeStory({ args: { label: 'story' } }, meta);
        render(Story(), createCanvas());

        expect(canvas.querySelector('test-portable')?.textContent).toBe('story');
    });

    test('renders stories returning HTML strings and DOM nodes', () => {
        const Html = composeStory({ render: () => '<test-portable label="html"></test-portable>' }, meta);
        render(Html(), createCanvas());
        expect(canvas.querySelector('test-portable')?.textContent).toBe('html');

        const element = document.createElement('p');
        element.textContent = 'node';
        const Node = composeStory({ render: () => element }, meta);
        render(Node(), createCanvas());
        expect(canvas.querySelector('p')?.textContent).toBe('node');
    });

    test('runs the story into a canvas', async () => {
        const Story = composeStory({ args: { label: 'run' } }, meta);
        await Story.run({ canvasElement: createCanvas() });

        expect(canvas.querySelector('test-portable')?.textContent).toBe('run');
    });

    test('names the story from the export name', () => {
        const Story = composeStory({}, meta, undefined, 'MyStory');

        expect(Story.storyName).toBe('MyStory');
    });
});

describe('composeStories', () => {
    test('composes every story of a module, skipping the meta', async () => {
        const { Primary, Secondary, ...others } = composeStories({
            default: meta,
            Primary: { args: { label: 'primary' } },
            Secondary: { args: { label: 'secondary' } },
        });

        expect(Object.keys(others)).toEqual([]);
        expect(Primary.args.label).toBe('primary');
        expect(Secondary.args.label).toBe('secondary');
        expect(Primary.storyName).toBe('Primary');

        await Secondary.run({ canvasElement: createCanvas() });
        expect(canvas.querySelector('test-portable')?.textContent).toBe('secondary');
    });
});

describe('renderStory', () => {
    test('renders the story into the root element', async () => {
        await renderStory({ args: { label: 'story' } }, createCanvas(), undefined, meta);

        expect(canvas.querySelector('test-portable')?.textContent).toBe('story');
    });

    test('lets the given args override the story ones', async () => {
        await renderStory({ args: { label: 'story' } }, createCanvas(), { label: 'override' }, meta);

        expect(canvas.querySelector('test-portable')?.textContent).toBe('override');
    });
});
