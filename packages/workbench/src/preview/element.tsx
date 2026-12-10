import { entries, importers } from 'virtual:csf/index';
import { project as baseProject } from 'virtual:csf/project';
import { globalTypes, title } from 'virtual:workbench/config';
import { Component, customElement, observe, property, state, type Template } from '@chialab/dna';
import {
    type Args,
    type ComposedStory,
    composeStories,
    type Meta,
    type ProjectAnnotations,
    type StoryRun,
} from '@chialab/vite-plugin-csf';
import { docsAutoplay } from '../core/docs-story.ts';
import { loadArgTypes, withElementArgTypes } from '../core/elements.ts';
import { type GlobalValues, normalizeGlobals } from '../core/globals.ts';
import { parseJsonObject } from '../core/routes.ts';
import { pageTitle } from '../core/title.ts';
import { applyFonts } from '../shell/brand.ts';
import { isMessage, type PreviewToShell, type ResizeMessage, sameGlobals, toCloneable } from '../shell/protocol.ts';
import { applyGlobals } from './globals.ts';

/** The query string of the page: the initial values of the properties of the preview. */
const params = new URLSearchParams(location.search);

/**
 * The preview of a story, `<wb-preview>`: the element of the page loaded in the shell iframe, in a new window, by
 * visual regression and by embeds. It renders a story with the adapter of the project annotations, and talks to the
 * shell with `postMessage`.
 *
 * Its properties start from the query string of the page (`id`, `args`, `globals`, `embed`, `viewMode`), and a change of the story,
 * of the args or of the globals renders the story again. The state of the story is in properties too, reflected to
 * attributes for the styles and for the tools that take screenshots: `layout` (the `layout` parameter), `ready` once the
 * story is rendered and `played` once its `play` function ran.
 */
@customElement('wb-preview')
export class Preview extends Component {
    /** The id of the story (`interaction-button--button-story`). */
    @property({ type: String }) story?: string;
    /** The args that override the ones of the story. */
    @property({ type: Object }) args: Args = parseJsonObject(params.get('args'));
    /** The globals of the story. */
    @property({ type: Object }) globals: GlobalValues = normalizeGlobals(
        globalTypes,
        parseJsonObject(params.get('globals'))
    );
    /** The page is embedded in another site, which can host it from another origin. */
    @property({ type: Boolean }) embed = false;
    /**
     * The story is shown in a page of the docs (`viewMode=docs`, the framed canvases): its `play` function runs only if
     * it declares `parameters.docs.story.autoplay: true`, as in Storybook.
     */
    @property({ type: String }) viewMode: 'story' | 'docs' = params.get('viewMode') === 'docs' ? 'docs' : 'story';
    /** The layout of the story on show: `padded`, `centered` or `fullscreen`. */
    @property({ type: String }) layout?: string;
    /** The story is rendered. */
    @property({ type: Boolean }) ready = false;
    /** The `play` function of the story ran. */
    @property({ type: Boolean }) played = false;

    @state() private error?: string;

    /** The container of the story: the adapter of the project renders in it, the template does not touch its children. */
    private readonly canvas = document.createElement('div');
    private readonly project: ProjectAnnotations = withElementArgTypes(baseProject);
    /** The story on show: `run` unmounts it, and a change of its args renders it again in place (`run.update`). */
    private mounted?: { id: string; run: StoryRun };
    /** Loads are serialized: a render must finish (and clean up) before the next one starts. */
    private queue: Promise<void> = Promise.resolve();
    private resizeObserver?: ResizeObserver;
    /** The story is rendered on changes once the element is connected. */
    private started = false;

    connectedCallback(): void {
        super.connectedCallback();
        // From the query string, unless they are set; set here, so that the attributes reflect them.
        this.story ??= params.get('id') ?? undefined;
        this.embed ||= params.has('embed');
        // The fonts of the workbench, on the element: the variables of the document are the project's.
        applyFonts(this);
        this.applyGlobals();
        window.addEventListener('message', this.onMessage);
        // With the automatic theme the story follows the system; the shell sends the globals chosen in it.
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', this.applyGlobals);
        if (this.embed && window.parent !== window) {
            // Embedded in a page of another origin: tell the host how tall the story is.
            this.resizeObserver = new ResizeObserver(() => {
                const message: ResizeMessage = {
                    type: 'workbench:resize',
                    height: this.getBoundingClientRect().height,
                    layout: this.layout,
                };
                window.parent.postMessage(message, '*');
            });
            this.resizeObserver.observe(this);
        }
        // Keep the preview alive across HMR of story files: the story function is replaced, the story rendered again.
        import.meta.hot?.on('vite:afterUpdate', this.schedule);
        this.started = true;
        this.schedule();
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.started = false;
        window.removeEventListener('message', this.onMessage);
        matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', this.applyGlobals);
        this.resizeObserver?.disconnect();
        import.meta.hot?.off('vite:afterUpdate', this.schedule);
        this.queue = this.queue.then(() => this.unmount()).catch((error: unknown) => this.showError(error));
    }

    @observe('story')
    protected storyChanged(): void {
        if (this.started) {
            this.schedule();
        }
    }

    @observe('args')
    protected argsChanged(): void {
        if (this.started) {
            this.queue = this.queue.then(() => this.update()).catch((error: unknown) => this.showError(error));
        }
    }

    @observe('globals')
    protected globalsChanged(): void {
        if (this.started) {
            this.applyGlobals();
            this.schedule();
        }
    }

    render(): Template {
        return (
            <>
                <div
                    ref={this.canvas}
                    class="wb-preview-canvas"
                />
                {this.error ? <pre class="wb-preview-error">{this.error}</pre> : null}
            </>
        );
    }

    /** Apply the globals to the document; the automatic theme follows the shell and the system. */
    private applyGlobals = (): void => applyGlobals(this.globals);

    private schedule = (): Promise<void> => {
        this.queue = this.queue.then(() => this.load()).catch((error: unknown) => this.showError(error));
        return this.queue;
    };

    private showError(error: unknown): void {
        console.error(error);
        this.error = error instanceof Error ? `${error.message}\n\n${error.stack ?? ''}` : String(error);
    }

    private postToShell(message: PreviewToShell): void {
        if (window.parent !== window) {
            window.parent.postMessage(toCloneable(message), location.origin);
        }
    }

    private async load(): Promise<void> {
        this.error = undefined;
        this.ready = false;
        this.played = false;
        const id = this.story;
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

        this.layout = (composed.parameters.layout as string | undefined) ?? 'padded';
        document.title = pageTitle(entry, title);

        await this.unmount();
        const run = await composed.run({
            canvasElement: this.canvas,
            args: this.args,
            globals: this.globals,
            viewMode: this.viewMode,
            play: this.viewMode !== 'docs' || docsAutoplay(composed.parameters),
            onRendered: (info) => this.rendered(composed, info),
        });
        this.mounted = { id: composed.id, run };
        this.played = true;
    }

    /**
     * Render the story on show again with the args, in place: the module is not imported again and `play` does not run
     * again. Another story, or none, is loaded.
     */
    private async update(): Promise<void> {
        const mounted = this.mounted;
        if (!mounted || mounted.id !== this.story) {
            return this.load();
        }
        this.error = undefined;
        this.ready = false;
        await mounted.run.update(this.args);
    }

    private async unmount(): Promise<void> {
        const mounted = this.mounted;
        this.mounted = undefined;
        await mounted?.run();
    }

    private rendered(composed: ComposedStory, { source, args }: { source?: string; args: Args }): void {
        this.ready = true;
        this.postToShell({
            type: 'workbench:rendered',
            id: composed.id,
            args,
            argTypes: composed.argTypes,
            source,
        });
    }

    /** Run axe on the story (the library is loaded on demand: it is big) and send the violations to the shell. */
    private async runAxe(): Promise<void> {
        const id = this.story ?? '';
        try {
            const { default: axe } = await import('axe-core');
            // Wait for the render in progress: the result must describe the story as the user sees it.
            await this.queue;
            const results = await axe.run(this.canvas);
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
            this.args = event.data.args;
        } else if (isMessage(event.data, 'workbench:run-axe')) {
            this.runAxe();
        } else if (isMessage(event.data, 'workbench:update-globals')) {
            const globals = normalizeGlobals(globalTypes, event.data.globals);
            if (!sameGlobals(globals, this.globals)) {
                this.globals = globals;
            }
        }
    };
}
