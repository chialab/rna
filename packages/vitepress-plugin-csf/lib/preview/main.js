import { globalTypes } from 'virtual:vitepress-plugin-csf/config';
import { filterControls, normalizeGlobals } from '@chialab/vite-plugin-csf';
import { applyGlobals as applyPreviewGlobals, docsAutoplay } from '@chialab/vite-plugin-csf/preview';
import { isMessage, parseJsonObject, toCloneable } from '@chialab/vite-plugin-csf/protocol';
import { loadStory } from '../stories.js';
import styles from './preview.css?inline';

/**
 * @import { Args, Decorator, ProjectAnnotations, StoryRun } from '@chialab/vite-plugin-csf'
 * @import { Message } from '@chialab/vite-plugin-csf/protocol'
 */

/**
 * The frame of a story (`__csf/preview.html`), isolated from the styles and the scripts of the site: it renders
 * the story of its `id` with the args and the globals of its query, tells the page what it rendered, and renders it
 * again with the args and the globals of the page. With `embed` it is a canvas of the docs, and tells the page how tall
 * the story is. Its element has the state of the story, for the styles and for the tools that take screenshots:
 * `layout` (the `layout` parameter), `ready` once the story is rendered and `played` once its `play` function ran.
 */

/**
 * The globals of the story on the document of the frame. The dark theme also gives it the `dark` class, as VitePress does
 * to the site, so the themes that follow the variables of VitePress (`.dark { --vp-c-bg: … }`) work in the frame too.
 * @param {Parameters<typeof applyPreviewGlobals>[0]} globals
 */
const applyGlobals = (globals) => {
    applyPreviewGlobals(globals);
    document.documentElement.classList.toggle('dark', document.documentElement.dataset.theme === 'dark');
};

const style = document.createElement('style');
style.textContent = styles;
document.head.append(style);

const params = new URLSearchParams(location.search);
const id = params.get('id') ?? '';
const embed = params.has('embed');
const viewMode = params.get('viewMode') === 'docs' ? 'docs' : 'story';
const element = /** @type {HTMLElement} */ (document.getElementById('vp-csf-preview'));
const canvas = document.createElement('div');
canvas.className = 'vp-csf-preview-canvas';
const error = document.createElement('pre');
error.className = 'vp-csf-preview-error';
element.append(canvas);

/** @type {Args} */
let args = parseJsonObject(params.get('args'));
let globals = normalizeGlobals(globalTypes, parseJsonObject(params.get('globals')));
/** @type {StoryRun | undefined} */
let mounted;
/** The source of the last render, recorded by `sourceDecorator`. */
let source = /** @type {string | undefined} */ (undefined);

/**
 * Record the source of what the story renders with its args, with the decorators of the story and of its meta but not
 * the ones of the project.
 * @param {ProjectAnnotations} project The annotations the story is composed with.
 * @returns {Decorator}
 */
const sourceDecorator = (project) => (storyFn, context) => {
    const result = storyFn();
    try {
        source = project.adapter?.toSource?.(result, context) || undefined;
    } catch (error) {
        console.error(error);
        source = undefined;
    }
    return result;
};

/** Loads are serialized: a render must finish (and clean up) before the next one starts. */
let queue = Promise.resolve();

/** @param {Message} message */
const post = (message) => {
    if (parent !== window) {
        parent.postMessage(toCloneable(message), location.origin);
    }
};

/** The height of the story, for the framed canvases of the docs. */
const postSize = () =>
    post({
        type: 'csf:resize',
        height: element.getBoundingClientRect().height,
        layout: element.getAttribute('layout') ?? undefined,
    });

/** @param {unknown} reason */
function showError(reason) {
    console.error(reason);
    error.textContent = reason instanceof Error ? `${reason.message}\n\n${reason.stack ?? ''}` : String(reason);
    element.append(error);
}

async function unmount() {
    const run = mounted;
    mounted = undefined;
    await run?.();
}

async function load() {
    error.remove();
    element.removeAttribute('ready');
    element.removeAttribute('played');
    const story = await loadStory(id, (project) => [sourceDecorator(project)]);
    if (!story) {
        throw new Error(`Story "${id}" not found.`);
    }
    element.setAttribute('layout', String(story.parameters.layout ?? 'padded'));
    document.title = story.name;
    await unmount();
    mounted = await story.run({
        canvasElement: canvas,
        args,
        globals,
        viewMode,
        // In the docs the `play` function runs only when the story asks for it, as in Storybook.
        play: viewMode !== 'docs' || docsAutoplay(story.parameters),
        onRendered: (info) => {
            element.setAttribute('ready', '');
            // The page shows the story once it is rendered: it gets its height first, so that it grows to it.
            if (embed) {
                postSize();
            }
            post({
                type: 'csf:rendered',
                id,
                args: info.args,
                argTypes: filterControls(story.argTypes, info.args, story.parameters),
                source,
            });
        },
    });
    element.setAttribute('played', '');
}

const schedule = () => {
    queue = queue.then(load).catch(showError);
    return queue;
};

/** Render the story again with the args, in place: the module is not imported again and `play` does not run again. */
const update = () => {
    queue = queue
        .then(async () => {
            if (!mounted) {
                return load();
            }
            error.remove();
            element.removeAttribute('ready');
            await mounted.update(args);
        })
        .catch(showError);
};

/** Run axe on the story (the library is loaded on demand: it is big) and send the violations to the page. */
async function runAxe() {
    try {
        const { default: axe } = await import('axe-core');
        // Wait for the render in progress: the result must describe the story as the user sees it.
        await queue;
        const results = await axe.run(canvas);
        post({
            type: 'csf:axe-result',
            id,
            passes: results.passes.length,
            incomplete: results.incomplete.length,
            violations: results.violations.map((violation) => ({
                id: violation.id,
                impact: violation.impact ?? 'minor',
                description: violation.help,
                helpUrl: violation.helpUrl,
                nodes: violation.nodes.map((node) => ({
                    target: node.target.join(' '),
                    html: node.html.slice(0, 240),
                })),
            })),
        });
    } catch (reason) {
        post({
            type: 'csf:axe-result',
            id,
            passes: 0,
            incomplete: 0,
            violations: [],
            error: reason instanceof Error ? reason.message : String(reason),
        });
    }
}

addEventListener('message', (event) => {
    if (event.source !== parent || event.origin !== location.origin) {
        return;
    }
    if (isMessage(event.data, 'csf:update-args')) {
        args = event.data.args;
        update();
    } else if (isMessage(event.data, 'csf:update-globals')) {
        const next = normalizeGlobals(globalTypes, event.data.globals);
        if (globalTypes.some((type) => next[type.id] !== globals[type.id])) {
            globals = next;
            applyGlobals(globals);
            schedule();
        }
    } else if (isMessage(event.data, 'csf:run-axe')) {
        runAxe();
    }
});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyGlobals(globals));

if (embed) {
    element.setAttribute('embed', '');
    new ResizeObserver(postSize).observe(element);
}

// The story is rendered again when its module changes.
import.meta.hot?.on('vite:afterUpdate', schedule);

applyGlobals(globals);
schedule();
