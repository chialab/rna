import { entries, importers } from 'virtual:csf/index';
import { project as baseProject } from 'virtual:csf/project';
import { globalTypes, title } from 'virtual:workbench/config';
import {
    type Args,
    composeStories,
    type GlobalValues,
    type Meta,
    normalizeGlobals,
    type ProjectAnnotations,
} from '@chialab/vite-plugin-csf';
import { loadArgTypes, withElementArgTypes } from '../core/elements.ts';
import { parseJsonObject } from '../core/routes.ts';
import { pageTitle } from '../core/title.ts';
import { applyFonts } from '../shell/brand.ts';
import { isMessage, type PreviewToShell, toCloneable } from '../shell/protocol.ts';
import { applyGlobals } from './globals.ts';

/** The box of the errors, in the shadow root: the children of the element are the story. */
const SHADOW = `<style>
:host {
    display: block;
}
[part='error'] {
    position: fixed;
    inset: 0;
    z-index: 1000;
    overflow: auto;
    margin: 0;
    padding: 2rem;
    background: #fff1f2;
    color: #881337;
    font: 14px / 1.5 ui-monospace, monospace;
    white-space: pre-wrap;
}
[part='error'][hidden] {
    display: none;
}
</style><slot></slot><pre part="error" hidden></pre>`;

/**
 * The preview of a story, `<wb-preview>`: the element of the page loaded in the shell iframe, in a new window, by
 * visual regression and by embeds. It renders the story of the URL in its children, with the adapter of the project
 * annotations, and talks to the shell with `postMessage`. It is a plain custom element, not a DNA one like the shell:
 * the page of the preview loads the stories and their framework only.
 *
 * Query string of the page:
 * - `id`: story id (`interaction-button--button-story`)
 * - `args`: JSON object with args overrides
 * - `globals`: JSON object with globals
 * - `embed`: the page is embedded in another site, which can host it from another origin
 *
 * The state of the story is in the attributes of the element: `data-layout` (the `layout` parameter),
 * `data-story-ready` once the story is rendered and `data-story-played` once its `play` function ran.
 */
export class Preview extends HTMLElement {
    private readonly params = new URLSearchParams(location.search);
    private readonly globals: GlobalValues = normalizeGlobals(globalTypes, parseJsonObject(this.params.get('globals')));
    private readonly project: ProjectAnnotations = withElementArgTypes(baseProject);
    private readonly errorBox: HTMLElement;
    private overrides: Args = parseJsonObject(this.params.get('args'));
    private cleanup?: () => Promise<void>;
    /** Loads are serialized: a render must finish (and clean up) before the next one starts. */
    private queue: Promise<void> = Promise.resolve();
    private resizeObserver?: ResizeObserver;

    constructor() {
        super();
        const shadow = this.attachShadow({ mode: 'open' });
        shadow.innerHTML = SHADOW;
        this.errorBox = shadow.querySelector('[part="error"]') as HTMLElement;
    }

    private get embed(): boolean {
        return this.params.has('embed');
    }

    connectedCallback(): void {
        // The fonts of the workbench, on the element: the variables of the document are the project's.
        applyFonts(this, 'wb-');
        this.applyGlobals();
        window.addEventListener('message', this.onMessage);
        if (this.globals.theme === 'auto') {
            // With the automatic theme the story follows the shell and the system.
            window.addEventListener('storage', this.applyGlobals);
            matchMedia('(prefers-color-scheme: dark)').addEventListener('change', this.applyGlobals);
        }
        if (this.embed && window.parent !== window) {
            // Embedded in a page of another origin: tell the host how tall the story is.
            this.resizeObserver = new ResizeObserver(() => {
                window.parent.postMessage(
                    { type: 'workbench:resize', height: this.getBoundingClientRect().height },
                    '*'
                );
            });
            this.resizeObserver.observe(this);
        }
        // Keep the preview alive across HMR of story files: the story function is replaced, the story rendered again.
        import.meta.hot?.on('vite:afterUpdate', this.schedule);
        this.schedule();
    }

    disconnectedCallback(): void {
        window.removeEventListener('message', this.onMessage);
        window.removeEventListener('storage', this.applyGlobals);
        matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', this.applyGlobals);
        this.resizeObserver?.disconnect();
        import.meta.hot?.off('vite:afterUpdate', this.schedule);
        this.queue = this.queue.then(() => this.cleanup?.()).catch((error: unknown) => this.showError(error));
    }

    private applyGlobals = (): void => applyGlobals(this.globals);

    private schedule = (): Promise<void> => {
        this.queue = this.queue.then(() => this.load()).catch((error: unknown) => this.showError(error));
        return this.queue;
    };

    private showError(error: unknown): void {
        console.error(error);
        this.errorBox.hidden = false;
        this.errorBox.textContent = error instanceof Error ? `${error.message}\n\n${error.stack ?? ''}` : String(error);
    }

    private postToShell(message: PreviewToShell): void {
        if (window.parent !== window) {
            window.parent.postMessage(toCloneable(message), location.origin);
        }
    }

    private async load(): Promise<void> {
        this.errorBox.hidden = true;
        delete this.dataset.storyReady;
        delete this.dataset.storyPlayed;
        const id = this.params.get('id');
        const entry = entries.find((item) => item.id === id);
        if (!entry) {
            throw new Error(`Story "${id}" not found. Known stories: ${entries.length}.`);
        }
        const importer = importers[entry.importPath];
        if (!importer) {
            throw new Error(`No importer for ${entry.importPath}.`);
        }
        const module = (await importer()) as { default?: Meta } & Record<string, unknown>;
        await loadArgTypes([module.default?.component]);
        const composed = Object.values(composeStories(module, this.project)).find((story) => story.id === entry.id);
        if (!composed) {
            throw new Error(`Story "${entry.id}" not exported by ${entry.importPath}.`);
        }

        this.dataset.layout = (composed.parameters.layout as string | undefined) ?? 'padded';
        document.title = pageTitle(entry, title);

        await this.cleanup?.();
        this.cleanup = await composed.run({
            canvasElement: this,
            args: this.overrides,
            globals: this.globals,
            onRendered: ({ source }) => {
                this.dataset.storyReady = 'true';
                this.postToShell({
                    type: 'workbench:rendered',
                    id: composed.id,
                    args: { ...composed.args, ...this.overrides },
                    argTypes: composed.argTypes,
                    source,
                });
            },
        });
        this.dataset.storyPlayed = 'true';
    }

    /** Run axe on the story (the library is loaded on demand: it is big) and send the violations to the shell. */
    private async runAxe(): Promise<void> {
        const id = this.params.get('id') ?? '';
        try {
            const { default: axe } = await import('axe-core');
            // Wait for the render in progress: the result must describe the story as the user sees it.
            await this.queue;
            const results = await axe.run(this);
            this.postToShell({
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
            this.postToShell({
                type: 'workbench:axe-result',
                id,
                passes: 0,
                incomplete: 0,
                violations: [],
                error: error instanceof Error ? error.message : String(error),
            });
        }
    }

    private onMessage = (event: MessageEvent): void => {
        // Embeds can be hosted by another origin, the shell by the same one.
        if (event.source !== window.parent || (!this.embed && event.origin !== location.origin)) {
            return;
        }
        if (isMessage(event.data, 'workbench:update-args')) {
            this.overrides = event.data.args;
            this.schedule();
        } else if (isMessage(event.data, 'workbench:run-axe')) {
            this.runAxe();
        }
    };
}

customElements.define('wb-preview', Preview);
