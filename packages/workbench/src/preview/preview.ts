import { entries, importers } from 'virtual:csf/index';
import { project as baseProject } from 'virtual:csf/project';
import { globalTypes, title } from 'virtual:workbench/config';
import { composeStories, type Meta, normalizeGlobals, type ProjectAnnotations } from '@chialab/vite-plugin-csf';
import { loadArgTypes, withElementArgTypes } from '../core/elements.ts';
import { parseJsonObject } from '../core/routes.ts';
import { pageTitle } from '../core/title.ts';
import { applyFonts } from '../shell/brand.ts';
import { isMessage, type PreviewToShell, toCloneable } from '../shell/protocol.ts';
import { applyGlobals } from './globals.ts';
import './preview.css';

const params = new URLSearchParams(location.search);
const globals = normalizeGlobals(globalTypes, parseJsonObject(params.get('globals')));
applyGlobals(globals);
// With the automatic theme the story follows the shell and the system.
if (globals.theme === 'auto') {
    window.addEventListener('storage', () => applyGlobals(globals));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyGlobals(globals));
}

/**
 * Preview page, loaded in the shell iframe, in a new window, by visual regression and by embeds.
 *
 * Query string:
 * - `id`: story id (`interaction-button--button-story`)
 * - `args`: JSON object with args overrides
 * - `globals`: JSON object with globals
 * - `embed`: hide anything that is not the story
 */

const project: ProjectAnnotations = withElementArgTypes(baseProject);

const embed = params.has('embed');
const root = document.getElementById('workbench-root') as HTMLElement;
// The fonts of the workbench, on the container of the stories: the variables of the document are the project's.
applyFonts(root, 'wb-');
const errorBox = document.getElementById('workbench-error') as HTMLElement;

const showError = (error: unknown) => {
    console.error(error);
    errorBox.hidden = false;
    errorBox.textContent = error instanceof Error ? `${error.message}\n\n${error.stack ?? ''}` : String(error);
};

let cleanup: (() => Promise<void>) | undefined;

const postToShell = (message: PreviewToShell) => {
    if (window.parent !== window) {
        window.parent.postMessage(toCloneable(message), location.origin);
    }
};
let overrides: Record<string, unknown> = parseJsonObject(params.get('args'));

async function load() {
    errorBox.hidden = true;
    delete document.documentElement.dataset.storyReady;
    delete document.documentElement.dataset.storyPlayed;
    const id = params.get('id');
    const entry = entries.find((e) => e.id === id);
    if (!entry) {
        throw new Error(`Story "${id}" not found. Known stories: ${entries.length}.`);
    }
    const importer = importers[entry.importPath];
    if (!importer) {
        throw new Error(`No importer for ${entry.importPath}.`);
    }
    const module = (await importer()) as { default?: Meta } & Record<string, unknown>;
    await loadArgTypes([module.default?.component]);
    const composed = Object.values(composeStories(module, project)).find((story) => story.id === entry.id);
    if (!composed) {
        throw new Error(`Story "${entry.id}" not exported by ${entry.importPath}.`);
    }

    document.body.dataset.layout = (composed.parameters.layout as string | undefined) ?? 'padded';
    document.title = pageTitle(entry, title);

    await cleanup?.();
    cleanup = await composed.run({
        canvasElement: root,
        args: overrides,
        globals,
        onRendered: ({ source }) => {
            document.documentElement.dataset.storyReady = 'true';
            postToShell({
                type: 'workbench:rendered',
                id: composed.id,
                args: { ...composed.args, ...overrides },
                argTypes: composed.argTypes,
                source,
            });
        },
    });
    document.documentElement.dataset.storyPlayed = 'true';
}

// Loads are serialized: a render must finish (and clean up) before the next one starts.
let queue: Promise<void> = Promise.resolve();
const schedule = () => {
    queue = queue.then(load).catch(showError);
    return queue;
};

/** Run axe on the story (the library is loaded on demand: it is big) and send the violations to the shell. */
async function runAxe() {
    const id = params.get('id') ?? '';
    try {
        const { default: axe } = await import('axe-core');
        // Wait for the render in progress: the result must describe the story as the user sees it.
        await queue;
        const results = await axe.run(root);
        postToShell({
            type: 'workbench:axe-result',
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
    } catch (error) {
        postToShell({
            type: 'workbench:axe-result',
            id,
            passes: 0,
            incomplete: 0,
            violations: [],
            error: error instanceof Error ? error.message : String(error),
        });
    }
}

window.addEventListener('message', (event) => {
    // Embeds can be hosted by another origin, the shell and the docs by the same one.
    if (event.source !== window.parent || (!embed && event.origin !== location.origin)) {
        return;
    }
    if (isMessage(event.data, 'workbench:update-args')) {
        overrides = event.data.args;
        schedule();
    } else if (isMessage(event.data, 'workbench:run-axe')) {
        runAxe();
    }
});

schedule();

// Embedded in a page of another origin (`<catalog-story>`): tell the host how tall the story is.
if (embed && window.parent !== window) {
    new ResizeObserver(() => {
        window.parent.postMessage({ type: 'workbench:resize', height: root.getBoundingClientRect().height }, '*');
    }).observe(root);
}

// Keep the preview alive across HMR of story files: the story function is replaced, the page re-rendered.
if (import.meta.hot) {
    import.meta.hot.on('vite:afterUpdate', schedule);
}
