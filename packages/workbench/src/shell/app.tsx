import { globalParams, globalTypes, layout, title, visions } from 'virtual:workbench/config';
import { entries, sources } from 'virtual:workbench/index';
import { customElement, state, type Template } from '@chialab/dna';
import { focusTrapBehavior, keyboardNavigationBehavior } from '@chialab/loock';
import { BrowserHistory, type Request, type Response, Route, App as RoutedApp } from '@chialab/synapse';
import type { Args } from '@chialab/vite-plugin-csf';
import type { Entry } from '../core/entry.ts';
import { type GlobalValues, normalizeGlobals } from '../core/globals.ts';
import { findEntry, parseLocation, previewUrl, routeUrl } from '../core/routes.ts';
import { pageTitle } from '../core/title.ts';
import { applyFonts } from './brand.ts';
import { resolveControls } from './controls.ts';
import { codeElement } from './highlight.ts';
import { iconElement } from './icons.ts';
import { AccessibilityPanel } from './panels/accessibility.tsx';
import { renderControls } from './panels/controls.tsx';
import { PreviewTools } from './panels/preview-tools.tsx';
import { TestsPanel } from './panels/tests.tsx';
import { type AxeResultMessage, isMessage, type RenderedMessage, type ShellToPreview } from './protocol.ts';
import { applyScheme, followScheme } from './scheme.ts';
import { Section, SectionAction } from './section.tsx';
import { BASE_URL, HeaderLinks, Logo, Toc, type TocActions } from './sidebar.tsx';
import { Stage } from './stage.tsx';
import './splitter.ts';
import { readStored, writeStored } from './storage.ts';
import { tests } from './tests.ts';
import { home, sidebarEntries, type TocComponent } from './toc.ts';

/** The search field, the links and the component headers of the sidebar, that the arrow keys move through. */
const TOC_ITEMS = 'nav[aria-label="Stories"] :is(input[type=search], a[data-route], summary)';

/** The path of an entry for the router, from the base URL, with the args that are set. */
const routeOf = (entry: Entry, args: Args = {}): string => routeUrl('', entry, args);

/**
 * The workbench shell: story tree, toolbar, preview iframe and controls.
 * Light DOM, styled with Tailwind utilities. The URL is handled by the router of Synapse: every path goes to `route`,
 * which shows the entry it points to; the links of the entries (`data-route`) and the history navigate.
 */
@customElement('wb-app')
export class App extends RoutedApp {
    @state() private selected?: Entry;
    @state() private info?: RenderedMessage;
    @state() private source?: string;
    @state() private frameSrc = '';
    @state() private search = '';
    @state() private viewport = 'responsive';
    @state() private rotated = false;
    @state() private globals: GlobalValues = normalizeGlobals(globalTypes, readStored('wb:globals', {}));
    @state() private notFound?: string;
    @state() private axe?: AxeResultMessage | 'running';
    @state() private vision = 'none';
    @state() private menuOpen = false;
    @state() private tocWidth = readStored('wb:toc', layout.toc.default);
    @state() private panelWidth = readStored('wb:panel', layout.panel.default);
    /**
     * The args set in the controls: the controls show them over the args the preview reports, which can be older than
     * what the user typed (the preview renders the story again asynchronously).
     */
    @state() private overrides: Args = {};
    /** Mutated in place: the changes call `forceUpdate`. */
    private expanded = new Set<string>();
    private unfollowScheme?: () => void;
    private unsubscribeTests?: () => void;
    private navigation = keyboardNavigationBehavior(this, {
        include: [TOC_ITEMS],
        prevKeys: ['ArrowUp'],
        nextKeys: ['ArrowDown'],
        firstKeys: [],
        lastKeys: [],
        shouldIgnoreEvent: (event) => !(event.target as HTMLElement).matches(TOC_ITEMS),
    });

    initialize(): void {
        super.initialize();
        this.history = new BrowserHistory();
        this.base = BASE_URL;
        // The routes are directories: the prerendered pages are `<path>/index.html`.
        this.trailingSlash = true;
        this.routes = [new Route({ pattern: '*', handler: (request, response) => this.route(request, response) })];
    }

    connectedCallback(): void {
        super.connectedCallback();
        // The variables of the styles of the shell are on its element, not on the document.
        applyFonts(this);
        this.unfollowScheme = followScheme(this);
        window.addEventListener('message', this.onMessage);
        window.addEventListener('keydown', this.onKeyDown);
        this.unsubscribeTests = tests.subscribe(() => this.forceUpdate());
        this.navigation.connect();
        this.start().catch((error: unknown) => console.error(error));
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.stop();
        this.unfollowScheme?.();
        window.removeEventListener('message', this.onMessage);
        window.removeEventListener('keydown', this.onKeyDown);
        this.unsubscribeTests?.();
        this.navigation.disconnect();
    }

    /** The search field of the sidebar. */
    private readonly searchField = document.createElement('input');
    /** The sidebar: a drawer on small screens. */
    private readonly drawer = document.createElement('aside');
    /**
     * The focus of the open drawer: it moves into the drawer (the search field, its first focusable element), Tab stays
     * in it, and once it is closed the focus goes back where it was (the button that opened it). Escape closes it.
     */
    private readonly drawerFocus = focusTrapBehavior(this.drawer, {
        // A click on the backdrop closes the drawer, it does not leave the focus out of it.
        exitOnFocusOut: false,
        onExit: () => {
            this.menuOpen = false;
        },
    });
    /** The frame of the preview, with the address it was made for: a new one for every address (see `Stage`). */
    private frameRef?: { src: string; element: HTMLIFrameElement };

    private get frame(): HTMLIFrameElement | undefined {
        return this.frameRef?.src === this.frameSrc ? this.frameRef.element : undefined;
    }

    /** The frame of the address on show, made when the address changes. */
    private frameOf(src: string): HTMLIFrameElement {
        if (this.frameRef?.src !== src) {
            const element = document.createElement('iframe');
            // The globals may have changed since the address was made, or the frame was loaded again: it gets the
            // current ones.
            element.addEventListener('load', () => this.syncGlobals(element));
            this.frameRef = { src, element };
        }
        return this.frameRef.element;
    }

    private onKeyDown = (event: KeyboardEvent): void => {
        const target = event.target as HTMLElement | null;
        const typing = target?.matches('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
        const command = event.metaKey || event.ctrlKey;
        if (event.key === 'Escape' && this.menuOpen) {
            this.menuOpen = false;
        } else if ((event.key === '[' || event.key === ']') && !typing && !command && !event.altKey) {
            // `[` and `]` go to the previous and next entry of the sidebar.
            const list = sidebarEntries(entries);
            const index = list.findIndex((item) => item.id === this.selected?.id);
            const next = list[index + (event.key === ']' ? 1 : -1)];
            if (index >= 0 && next) {
                event.preventDefault();
                this.open(next);
            }
        } else if ((event.key === '/' && !typing && !command) || (command && event.key.toLowerCase() === 'k')) {
            // `/` and Ctrl/Cmd+K jump to the search, unless the user is typing somewhere.
            event.preventDefault();
            // Small screens: the search is in the drawer.
            this.menuOpen ||= !this.searchField.checkVisibility();
            this.searchField.focus();
            this.searchField.select();
        }
    };

    updatedCallback(): void {
        super.updatedCallback();
        // Once rendered: the drawer is visible, or hidden, and its elements can get the focus.
        if (this.menuOpen !== this.drawerFocus.connected) {
            (this.menuOpen ? this.drawerFocus.connect() : this.drawerFocus.disconnect(true)).catch((error: unknown) =>
                console.error(error)
            );
        }
    }

    /**
     * Only the links to an entry (`data-route`) are handled by the router; with a modifier key or another button they
     * keep the native behavior (new tab, ...).
     */
    async handleLink(event: Event, link: HTMLAnchorElement): Promise<void> {
        const { metaKey, ctrlKey, shiftKey, altKey, button } = event as MouseEvent;
        if (link.hasAttribute('data-route') && !metaKey && !ctrlKey && !shiftKey && !altKey && !button) {
            await super.handleLink(event, link);
        }
    }

    private onMessage = (event: MessageEvent) => {
        if (event.source !== this.frame?.contentWindow || event.origin !== location.origin) {
            return;
        }
        if (isMessage(event.data, 'workbench:rendered') && event.data.id === this.selected?.id) {
            this.info = event.data;
        } else if (isMessage(event.data, 'workbench:axe-result') && event.data.id === this.selected?.id) {
            this.axe = event.data;
        } else if (isMessage(event.data, 'workbench:hash') && /^#[^#]*$/.test(event.data.hash)) {
            // A heading of the docs page on show: the address of the shell follows it, without a new entry.
            history.replaceState(history.state, '', `${location.pathname}${location.search}${event.data.hash}`);
        }
    };

    /**
     * Every path of the router: show the entry it points to. The base URL is the home page, an unknown path is the 404.
     * A Storybook URL (`?path=/docs/…`), or one with the globals in the query, is redirected to the path of its entry.
     */
    private route(request: Readonly<Request>, response: Readonly<Response>): Response {
        const url = parseLocation(request.url.pathname, request.url.search, BASE_URL);
        const { args, globals, legacy } = url;
        const hasGlobals = Object.keys(globals).length > 0;
        if (hasGlobals) {
            // An older URL with the globals in the query: they are stored, as if chosen in the toolbar.
            this.globals = normalizeGlobals(globalTypes, { ...this.globals, ...globals });
            writeStored('wb:globals', this.globals);
            applyScheme(this.globals.theme ?? 'auto', this);
        }
        const entry = findEntry(entries, url);
        if ((legacy || hasGlobals) && entry) {
            // The router leaves the hash out of the paths: it is the one of the page, opened with this URL.
            return response.redirect(`${routeOf(entry, args)}${location.hash}`);
        }
        const target = url.route ?? url.id;
        this.notFound = target && !entry ? target : undefined;
        const next = this.notFound ? undefined : (entry ?? home(entries));
        // The args of the entry on show changed in the shell (`syncArgs`): the preview already has them.
        if (next !== this.selected || JSON.stringify(args) !== JSON.stringify(this.overrides)) {
            this.show(next, args);
        }
        return response as Response;
    }

    /** Open an entry: a navigation of the router, which shows it (`route`). */
    private open(entry: Entry, args: Args = {}) {
        this.menuOpen = false;
        this.navigate(routeOf(entry, args)).catch((error: unknown) => console.error(error));
    }

    private setGlobal(id: string, value: string): void {
        this.globals = { ...this.globals, [id]: value };
        writeStored('wb:globals', this.globals);
        if (id === 'theme') {
            applyScheme(value, this);
        }
        if (this.selected && id in globalParams) {
            // A global the stories read from the URL (`globalParams`) applies on load: the preview is loaded again.
            this.loadFrame(this.previewUrl(this.selected, this.overrides));
        } else {
            // The story is rendered again with the globals: the result of axe was for the previous render.
            this.axe = undefined;
            this.syncGlobals(this.frame);
        }
    }

    /** Send the globals to the preview or the docs page: they apply them without being loaded again. */
    private syncGlobals(frame: HTMLIFrameElement | undefined): void {
        const message: ShellToPreview = { type: 'workbench:update-globals', globals: this.globals };
        frame?.contentWindow?.postMessage(message, location.origin);
    }

    /** The page the frame shows for an entry: the preview of a story, or the docs page. */
    private previewUrl(entry: Entry, args: Args) {
        const url = previewUrl(BASE_URL, entry, { args, globals: this.globals, globalTypes, globalParams });
        // The hash of the page, opened with this URL, is a heading of the docs.
        return entry.type === 'docs' ? `${url}${location.hash}` : url;
    }

    private show(entry: Entry | undefined, args: Args = {}) {
        // One render for all the changes.
        this.collectUpdatesStart();
        this.selected = entry;
        this.overrides = args;
        this.loadFrame(entry && this.previewUrl(entry, args));
        this.source = undefined;
        this.menuOpen = false;
        this.loadSource(entry);
        if (entry) {
            this.notFound = undefined;
            this.expanded.add(entry.title);
            document.title = pageTitle(entry, title);
        }
        this.collectUpdatesEnd();
    }

    /**
     * Show a page in the frame, or none (a page not found). What the shell knew of the page it replaces is dropped: the
     * args it rendered, and an axe run whose result will never come (the messages of the old frame are ignored).
     */
    private loadFrame(src: string | undefined) {
        this.info = undefined;
        this.axe = undefined;
        if (src !== undefined) {
            this.frameSrc = src;
        }
    }

    private loadSource(entry: Entry | undefined) {
        if (!entry?.exportName) {
            return;
        }
        const { importPath, exportName } = entry;
        sources[importPath]?.()
            .then((module) => {
                if (this.selected === entry) {
                    this.source = module.default[exportName];
                }
            })
            .catch((error) => console.error(error));
    }

    private setArg(name: string, value: unknown) {
        this.overrides = { ...this.overrides, [name]: value };
        this.syncArgs();
    }

    private resetArgs() {
        this.overrides = {};
        this.syncArgs();
    }

    private syncArgs() {
        const message: ShellToPreview = { type: 'workbench:update-args', args: this.overrides };
        this.frame?.contentWindow?.postMessage(message, location.origin);
        this.updateUrl();
    }

    private updateUrl() {
        if (this.selected) {
            this.replace(routeOf(this.selected, this.overrides)).catch((error: unknown) => console.error(error));
        }
    }

    private setWidth(which: 'toc' | 'panel', size: number): void {
        this[`${which}Width`] = size;
        writeStored(`wb:${which}`, size);
    }

    /** What the sidebar needs to know about the app, and to ask it. */
    private get toc(): TocActions {
        return {
            selected: this.selected,
            search: this.search,
            expanded: this.expanded,
            previewUrl: (entry) => this.previewUrl(entry, {}),
        };
    }

    /**
     * Opening a component also opens its first page (the docs, then the stories). On the one that is already open,
     * the click only toggles.
     */
    private toggleComponent(component: TocComponent): void {
        const first = component.stories[0];
        if (first && this.selected?.title !== component.title) {
            this.open(first);
        } else if (!this.expanded.delete(component.title)) {
            this.expanded.add(component.title);
        }
        this.forceUpdate();
    }

    private runAxe(): void {
        this.axe = 'running';
        const message: ShellToPreview = { type: 'workbench:run-axe' };
        this.frame?.contentWindow?.postMessage(message, location.origin);
    }

    render(): Template {
        const args = { ...this.info?.args, ...this.overrides };
        const specs = this.info ? resolveControls(this.info.argTypes, args) : [];
        const source = this.info?.source ?? this.source;
        const logo = <Logo />;
        const links = (
            <HeaderLinks
                theme={this.globals.theme}
                onTheme={(value) => this.setGlobal('theme', value)}
            />
        );
        return (
            <div class="wb:flex wb:h-full wb:flex-col wb:bg-white wb:text-zinc-900 wb:md:flex-row">
                <svg
                    width="0"
                    height="0"
                    aria-hidden="true"
                    class="wb:absolute">
                    {visions
                        .filter((item) => item.matrix)
                        .map((item) => (
                            <filter id={`wb-${item.id}`}>
                                <feColorMatrix
                                    type="matrix"
                                    values={item.matrix}
                                />
                            </filter>
                        ))}
                </svg>
                <header class="wb:flex wb:shrink-0 wb:items-center wb:gap-2 wb:border-b wb:border-zinc-200 wb:bg-zinc-50 wb:px-2 wb:py-2 wb:md:hidden">
                    <button
                        type="button"
                        class="wb:inline-flex wb:size-9 wb:shrink-0 wb:cursor-pointer wb:items-center wb:justify-center wb:rounded-md wb:text-zinc-700 wb:transition-colors wb:hover:bg-zinc-100 wb:hover:text-zinc-900 wb:focus-visible:outline-2 wb:focus-visible:outline-offset-1 wb:focus-visible:outline-orange-500"
                        aria-label="Open the menu"
                        aria-haspopup="dialog"
                        aria-expanded={this.menuOpen ? 'true' : 'false'}
                        onclick={() => this.assign({ menuOpen: true })}>
                        {iconElement('menu')}
                    </button>
                    <div class="wb:min-w-0 wb:flex-1">{logo}</div>
                    {links}
                </header>
                {this.menuOpen ? (
                    <button
                        type="button"
                        aria-label="Close menu"
                        class="wb:fixed wb:inset-0 wb:z-40 wb:bg-black/40 wb:backdrop-blur-xs wb:md:hidden"
                        onclick={() => this.assign({ menuOpen: false })}
                    />
                ) : null}
                {/* A drawer on small screens, opened from the header; a resizable column from `md`. */}
                {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: `aria-modal` is only set with the dialog role. */}
                <aside
                    ref={this.drawer}
                    class={`wb:fixed wb:inset-y-0 wb:left-0 wb:z-50 wb:w-80 wb:max-w-[85vw] wb:overflow-y-auto wb:bg-zinc-50 wb:shadow-xl wb:md:static wb:md:block wb:md:w-(--wb-toc) wb:md:max-w-none wb:md:shrink-0 wb:md:shadow-none ${this.menuOpen ? 'wb:block' : 'wb:hidden'}`}
                    style={{ '--wb-toc': `${this.tocWidth}px` }}
                    role={this.menuOpen ? 'dialog' : undefined}
                    aria-modal={this.menuOpen ? 'true' : undefined}
                    aria-label="Stories">
                    <div class="wb:hidden wb:items-center wb:justify-between wb:gap-2 wb:px-5 wb:pt-6 wb:pb-2 wb:md:flex">
                        {logo}
                        {links}
                    </div>
                    <Toc
                        toc={this.toc}
                        searchField={this.searchField}
                        onSearch={(value) => this.assign({ search: value })}
                        onOpen={(entry) => this.open(entry)}
                        onToggle={(component) => this.toggleComponent(component)}
                    />
                </aside>
                <wb-splitter
                    class="wb:hidden wb:md:block"
                    aria-label="Resize the stories list"
                    value={this.tocWidth}
                    min={layout.toc.min}
                    max={layout.toc.max}
                    direction={1}
                    onsizechange={(event: CustomEvent<{ size: number }>) => this.setWidth('toc', event.detail.size)}
                />
                <main class="wb:flex wb:min-h-0 wb:min-w-0 wb:flex-1 wb:flex-col wb:lg:flex-row">
                    <Stage
                        selected={this.selected}
                        src={this.frameSrc}
                        frame={this.frameOf(this.frameSrc)}
                        notFound={this.notFound}
                        viewport={this.viewport}
                        rotated={this.rotated}
                        vision={this.vision}
                        toc={this.toc}
                    />
                    {this.selected?.type === 'docs' ? null : (
                        <>
                            <wb-splitter
                                class="wb:hidden wb:lg:block"
                                aria-label="Resize the side panel"
                                value={this.panelWidth}
                                min={layout.panel.min}
                                max={layout.panel.max}
                                direction={-1}
                                onsizechange={(event: CustomEvent<{ size: number }>) =>
                                    this.setWidth('panel', event.detail.size)
                                }
                            />
                            <div
                                class="wb:flex wb:max-h-72 wb:shrink-0 wb:flex-col wb:border-t wb:border-zinc-200 wb:lg:border-t-0 wb:overflow-y-auto wb:bg-white wb:lg:max-h-none wb:lg:w-(--wb-panel)"
                                style={{ '--wb-panel': `${this.panelWidth}px` }}>
                                <Section
                                    id="preview"
                                    label="Preview">
                                    <PreviewTools
                                        viewport={this.viewport}
                                        rotated={this.rotated}
                                        vision={this.vision}
                                        globals={this.globals}
                                        onChange={(key, value) =>
                                            key in this.globals
                                                ? this.setGlobal(key, String(value))
                                                : this.assign({ [key]: value })
                                        }
                                    />
                                </Section>
                                <Section
                                    id="controls"
                                    label="Controls"
                                    actions={
                                        specs.length ? (
                                            <SectionAction
                                                label="Reset"
                                                run={() => this.resetArgs()}
                                                reveal={false}
                                            />
                                        ) : undefined
                                    }>
                                    {renderControls(specs, args, (name, value) => this.setArg(name, value))}
                                </Section>
                                {source ? (
                                    <Section
                                        id="source"
                                        label="Source">
                                        <pre class="wb:m-3 wb:mt-0 wb:overflow-auto wb:rounded-md wb:border wb:border-(--wb-code-border) wb:bg-(--wb-code-bg) wb:p-3 wb:text-xs wb:leading-5 wb:text-(--wb-code-fg)">
                                            {codeElement(source, this.info?.source ? 'markup' : 'tsx')}
                                        </pre>
                                    </Section>
                                ) : null}
                                <AccessibilityPanel
                                    result={this.axe}
                                    onRun={() => this.runAxe()}
                                />
                                <TestsPanel
                                    path={this.selected?.importPath}
                                    onRun={tests.run}
                                    onCancel={tests.cancel}
                                />
                            </div>
                        </>
                    )}
                </main>
            </div>
        );
    }
}
