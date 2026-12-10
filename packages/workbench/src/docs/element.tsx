import { globalTypes, title } from 'virtual:workbench/config';
import DocsPage from 'virtual:workbench/docs-page';
import { entries, importers } from 'virtual:workbench/index';
import renderMdx from 'virtual:workbench/mdx-render';
import { Component, customElement, listen, observe, property, state, type Template } from '@chialab/dna';
import { type GlobalValues, normalizeGlobals } from '@chialab/vite-plugin-csf';
import { parseJsonObject } from '../core/routes.ts';
import { pageTitle } from '../core/title.ts';
import { applyGlobals } from '../preview/globals.ts';
import { applyFonts } from '../shell/brand.ts';
import { highlightAll } from '../shell/highlight.ts';
import { isMessage, sameGlobals } from '../shell/protocol.ts';
import { applyScheme } from '../shell/scheme.ts';
import { Alert, type ArgTypesElement, CodeGroup, loadStories } from './blocks.tsx';
import { buildToc, decorateCode, decorateLinks, followAnchor, markdownButton } from './chrome.ts';
import type { DocsPage as BaseDocsPage } from './page.tsx';
import * as styles from './styles.ts';

/** The query string of the page: the initial values of the properties of the docs. */
const params = new URLSearchParams(location.search);

/** The ghost of the page shows up after this delay (the animation of `docs.css`)… */
const GHOST_DELAY = 200;
/** …and, once shown, stays at least this long, so that it does not flash. */
const GHOST_MIN = 2000;

// Before the element: it is defined, and upgraded, with its class.
/** The widths of the lines of the ghost of a page, in percent. */
const LINES = [
    [100, 95, 70],
    [100, 90, 95, 60],
];
const OUTLINE = [70, 55, -50, -60, 70, 45];

/** A ghost of a page (a title, paragraphs, a canvas, and the "On this page" list), in the given element. */
const ghost = (element: HTMLElement): Template => (
    <div
        ref={element}
        class={styles.ghost}
        role="status"
        aria-label="Loading the page">
        <div
            class={styles.ghostPage}
            aria-hidden="true">
            <div class={styles.ghostTitle} />
            {LINES[0]?.map((width) => (
                <div
                    class={styles.ghostLine}
                    style={{ width: `${width}%` }}
                />
            ))}
            <div class={styles.ghostCanvas} />
            <div class={styles.ghostHeading} />
            {LINES[1]?.map((width) => (
                <div
                    class={styles.ghostLine}
                    style={{ width: `${width}%` }}
                />
            ))}
        </div>
        <div
            class={styles.ghostOutline}
            aria-hidden="true">
            {OUTLINE.map((width) => (
                <div
                    class={styles.ghostOutlineLine}
                    style={{ width: `${Math.abs(width)}%`, marginInlineStart: width < 0 ? '1.5rem' : '0.75rem' }}
                />
            ))}
        </div>
    </div>
);

/**
 * The docs page of an MDX page, `<wb-docs>`: the element of the page the shell frames, which renders the MDX page in
 * the page of the docs (`DocsPage`, or the one of the project). Its properties start from the query string of the page
 * (`id`, `globals`). The stories of the page are rendered with the globals; the page follows the theme of the shell.
 * Until the page is rendered a ghost of it covers the frame; `ready` is set once it is.
 */
@customElement('wb-docs')
export class Docs extends Component {
    /** The id of the docs page (`interaction-button--docs`). */
    @property({ type: String }) page?: string;
    /** The globals of the stories of the page. */
    @property({ type: Object }) globals: GlobalValues = normalizeGlobals(
        globalTypes,
        parseJsonObject(params.get('globals'))
    );
    /** The page is rendered. */
    @property({ type: Boolean }) ready = false;

    @state() private error?: string;

    /** The page of the docs: the one of the project (`docsPage`) or the one of the workbench. */
    private readonly view = new DocsPage() as BaseDocsPage;
    private readonly ghost = document.createElement('div');
    /** The page is rendered on changes once the element is connected. */
    private started = false;
    /** Aborted when the content of the page is replaced, or the element is disconnected: it stops its observers. */
    private rendered?: AbortController;

    connectedCallback(): void {
        super.connectedCallback();
        // From the query string, unless it is set; set here, so that the attribute reflects it.
        this.page ??= params.get('id') ?? undefined;
        // The fonts of the workbench, on the element: the variables of the document are the project's.
        applyFonts(this);
        this.applyGlobals();
        // The globals chosen in the shell, without loading the page again.
        window.addEventListener('message', this.onMessage);
        // With the automatic theme the page follows the system.
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', this.applyGlobals);
        this.started = true;
        this.load().catch((error: unknown) => this.showError(error));
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.started = false;
        this.rendered?.abort();
        window.removeEventListener('message', this.onMessage);
        matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', this.applyGlobals);
    }

    /** The anchors of the page scroll to their heading without a new entry in the history (`followAnchor`). */
    @listen('click', 'a[href]')
    protected onLinkClick(event: MouseEvent, link: HTMLAnchorElement): void {
        followAnchor(event, link);
    }

    @observe('page')
    protected pageChanged(): void {
        if (this.started) {
            this.load().catch((error: unknown) => this.showError(error));
        }
    }

    /** The content of the page does not depend on the globals: only its stories are rendered again. */
    @observe('globals')
    protected globalsChanged(): void {
        if (this.started) {
            this.applyGlobals();
            for (const canvas of this.querySelectorAll('wb-canvas')) {
                canvas.refresh();
            }
        }
    }

    render(): Template {
        return (
            <>
                {this.view}
                {this.ready || this.error ? null : ghost(this.ghost)}
                {this.error ? <pre class={styles.errorBox}>{this.error}</pre> : null}
            </>
        );
    }

    /**
     * Apply the globals to the document, and its scheme to the element too (the variables of the workbench,
     * `tailwind.css`): the background of the page and its text always have the same scheme. The page has a scheme even
     * if the project has no theme global: the one of the shell.
     */
    private applyGlobals = (): void => {
        applyGlobals({ ...this.globals, theme: this.globals.theme ?? 'auto' });
        applyScheme(document.documentElement.dataset.theme ?? 'auto', this);
    };

    private onMessage = (event: MessageEvent): void => {
        if (event.source !== window.parent || event.origin !== location.origin) {
            return;
        }
        if (isMessage(event.data, 'workbench:update-globals')) {
            const globals = normalizeGlobals(globalTypes, event.data.globals);
            if (!sameGlobals(globals, this.globals)) {
                this.globals = globals;
            }
        }
    };

    private showError(error: unknown): void {
        console.error(error);
        this.error = error instanceof Error ? `${error.message}\n\n${error.stack ?? ''}` : String(error);
    }

    private async load(): Promise<void> {
        this.error = undefined;
        this.ready = false;
        const id = this.page;
        const entry = entries.find((item) => item.id === id && item.type === 'docs');
        if (!entry) {
            throw new Error(`Docs page "${id}" not found.`);
        }
        const importer = importers[entry.importPath];
        if (!importer) {
            throw new Error(`No importer for ${entry.importPath}.`);
        }
        // The stories of the page, for its canvases, before the page renders them.
        await loadStories(entry.related ?? []);
        const { default: Content } = (await importer()) as { default: unknown };
        // The page changed, or the element was disconnected, while it loaded.
        if (id !== this.page || !this.started) {
            return;
        }
        document.title = pageTitle(entry, title);

        const { content, toc } = this.view;
        this.rendered?.abort();
        const rendered = new AbortController();
        this.rendered = rendered;
        content.replaceChildren();
        // The blocks that the syntax of the docs adds (`remark-docs`): code groups and alerts.
        await renderMdx(Content, { components: { Alert, CodeGroup } }, content);
        // The API tables are part of the page as it is shown.
        await Promise.all([...content.querySelectorAll<ArgTypesElement>('wb-argtypes')].map((item) => item.loaded));
        highlightAll(content);
        content.prepend(markdownButton(entry.id));
        decorateCode(content);
        decorateLinks(content);
        this.view.outline = buildToc(content, toc, rendered.signal);
        await this.hideGhost();
        this.ready = true;
        if (location.hash) {
            document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
        }
    }

    /** At once if the ghost has not shown up yet, otherwise once it has been shown for `GHOST_MIN`. */
    private async hideGhost(): Promise<void> {
        // The animation started with the ghost: the time of the timeline when it did, plus its delay.
        const start = this.ghost.getAnimations()[0]?.startTime;
        const shownAt = (typeof start === 'number' ? start : 0) + GHOST_DELAY;
        const now = performance.now();
        if (now >= shownAt) {
            await new Promise((resolve) => setTimeout(resolve, shownAt + GHOST_MIN - now));
        }
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'wb-docs': Docs;
    }
}
