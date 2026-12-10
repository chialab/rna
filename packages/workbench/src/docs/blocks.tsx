import { project as baseProject } from 'virtual:csf/project';
import { load } from 'virtual:custom-elements';
import { globalParams, globalTypes } from 'virtual:workbench/config';
import { entries, importers } from 'virtual:workbench/index';
import { Component, customElement, observe, property, state, type Template } from '@chialab/dna';
import {
    type Args,
    type ComposedStory,
    type ArgTypes as CsfArgTypes,
    type Meta as CsfMeta,
    composeStories,
    type GlobalValues,
    normalizeGlobals,
    storyNameFromExport,
    toId,
} from '@chialab/vite-plugin-csf';
import {
    buildReferenceIndex,
    type ElementReference,
    type ReferenceItem,
    type ReferenceSection,
} from '@chialab/vite-plugin-csf/reference';
import { type DocsStoryOptions, docsStory } from '../core/docs-story.ts';
import { loadArgTypes, withElementArgTypes } from '../core/elements.ts';
import { codeElement } from '../core/highlight.ts';
import { isMessage } from '../core/protocol.ts';
import { idUrl, previewUrl } from '../core/routes.ts';
import { readStored, writeStored } from '../core/storage.ts';
import { codeBox } from './chrome.ts';
import * as styles from './styles.ts';

/**
 * The blocks of the MDX pages, `@chialab/workbench/blocks`. Every block but `Meta` is a custom element (`wb-*`, light
 * DOM, written with DNA), exported as its tag name: any JSX runtime of the pages (DNA, React, Preact, …) creates it as
 * an element and sets its props as properties, so `<Canvas of={Story} />` is a `<wb-canvas>` with `of` set. The
 * markdown of the pages has its own blocks (`@chialab/vite-plugin-csf-markdown`).
 *
 * The types of the stories are here too: a project imports the blocks of its pages and the types of its stories from
 * the workbench alone. `Meta` and `ArgTypes` are both a type of the stories and a block.
 */
export type {
    Args,
    Decorator,
    Parameters,
    PlayContext,
    StoryContext,
    StoryFn,
    StoryObj,
} from '@chialab/vite-plugin-csf';
export { DocsPage } from './page.tsx';
export { DesignToken, TokenGrid } from './tokens.tsx';
/** The default export of a stories module. */
export type Meta<TArgs extends object = Args> = CsfMeta<TArgs>;
/** The controls of the args of a story. */
export type ArgTypes = CsfArgTypes;

/** A story of the page, for `<Canvas of={...} />`, and how the docs show it (`parameters.docs.story`). */
interface DocsStory extends DocsStoryOptions {
    composed: ComposedStory;
}

const project = withElementArgTypes(baseProject);

/** The stories of the modules loaded by the page, by their CSF export. */
const stories = new Map<object, DocsStory>();

/** Import and compose the stories of the given modules (import paths of the index), for the canvases of a page. */
export async function loadStories(paths: string[]): Promise<void> {
    await Promise.all(
        paths.map(async (path) => {
            const module = (await importers[path]?.()) as ({ default?: CsfMeta } & Record<string, unknown>) | undefined;
            if (!module) {
                return;
            }
            await loadArgTypes([module.default?.component]);
            for (const [exportName, composed] of Object.entries(composeStories(module, project))) {
                const story = module[exportName];
                if (story && typeof story === 'object') {
                    stories.set(story, { composed, ...docsStory(composed.parameters) });
                }
            }
        })
    );
}

/** The height of the frame of a fullscreen story: it fills the viewport, it has no height of its own. */
const FULLSCREEN_HEIGHT = '480px';

/** The link of a canvas to its story in the workbench. */
const OpenLink = ({ id }: { id: string }): Template => (
    <a
        // The canvas does not clip its content: the link follows its rounded corners.
        class='wb:flex wb:items-center wb:gap-1 wb:rounded-b-[calc(var(--wb-radius-lg)-1px)] wb:border-t wb:border-zinc-200 wb:bg-zinc-50 wb:px-4 wb:py-3 wb:text-xs wb:font-medium wb:text-zinc-600 wb:no-underline wb:after:content-["→"] wb:hover:text-zinc-900'
        href={idUrl(import.meta.env.BASE_URL, entries, 'story', id)}
        target="_top">
        Open in the workbench
    </a>
);

/**
 * `<Canvas of={Stories.Primary} />`: a story of the page. It is rendered in the page, like Storybook does for the web
 * components, so floating content (menus, tooltips) is not clipped; a story that declares
 * `parameters.docs.story.inline: false` is rendered in a frame of the preview, as tall as the story.
 */
@customElement('wb-canvas')
export class CanvasElement extends Component {
    /** The CSF export of the story. */
    @property({ type: Object }) of?: object;
    /** The story is rendered in a frame. */
    @property({ type: Boolean }) framed = false;

    /** The container of an inline story: the adapter renders in it, the template does not touch its children. */
    private readonly canvas = document.createElement('div');
    /** The frame of a framed story. */
    private readonly frame = document.createElement('iframe');
    private story?: DocsStory;
    private cleanup?: () => Promise<void>;
    private observer?: IntersectionObserver;

    connectedCallback(): void {
        super.connectedCallback();
        // Its floating content (menus, tooltips) is not clipped, unless it is framed.
        styles.addClasses(
            this,
            'wb:my-4 wb:block wb:rounded-lg wb:border wb:border-zinc-200 wb:[&[framed]]:overflow-hidden'
        );
        window.addEventListener('message', this.onMessage);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        window.removeEventListener('message', this.onMessage);
        this.observer?.disconnect();
        this.cleanup?.().catch((error: unknown) => console.error(error));
    }

    @observe('of')
    protected ofChanged(): void {
        this.observer?.disconnect();
        this.cleanup?.().catch((error: unknown) => console.error(error));
        this.cleanup = undefined;
        this.canvas.replaceChildren();
        this.story = this.of ? stories.get(this.of) : undefined;
        this.framed = this.story?.inline === false;
        if (this.story?.inline) {
            this.mountLater(this.story);
        }
    }

    render(): Template {
        const story = this.story;
        if (!story) {
            return this.of ? <p class="wb:text-rose-700">The story of this canvas is not loaded by the page.</p> : null;
        }
        const { id } = story.composed;
        if (story.inline) {
            return (
                <>
                    <div
                        ref={this.canvas}
                        class="wb-canvas-story wb:p-4"
                    />
                    <OpenLink id={id} />
                </>
            );
        }
        return (
            <>
                <iframe
                    ref={this.frame}
                    // As tall as this until the preview tells the height of the story.
                    class="wb:block wb:h-30 wb:w-full wb:border-0"
                    title={story.composed.name}
                    src={previewUrl(
                        import.meta.env.BASE_URL,
                        { id, type: 'story' },
                        {
                            globals: this.globals,
                            globalTypes,
                            globalParams,
                            embed: true,
                            viewMode: 'docs',
                        }
                    )}
                    loading="lazy"
                    style={story.height ? { height: story.height } : undefined}
                />
                <OpenLink id={id} />
            </>
        );
    }

    /** Render the story once it gets near the viewport: a page can have a lot of them. */
    private mountLater(story: DocsStory): void {
        this.observer = new IntersectionObserver(
            (items) => {
                if (items.some((item) => item.isIntersecting)) {
                    this.observer?.disconnect();
                    this.mount(story).catch((error: unknown) => {
                        console.error(error);
                        this.canvas.textContent = `Unable to render the story "${story.composed.id}".`;
                    });
                }
            },
            { rootMargin: '400px' }
        );
        this.observer.observe(this);
    }

    /** The globals of the page, for the story: the same for the inline and for the framed ones. */
    private get globals(): GlobalValues {
        return (
            this.closest<HTMLElement & { globals?: GlobalValues }>('wb-docs')?.globals ??
            normalizeGlobals(globalTypes, {})
        );
    }

    private async mount(story: DocsStory): Promise<void> {
        // The `play` functions do not run in the docs, as in Storybook, unless the story asks for it.
        this.cleanup = await story.composed.run({
            canvasElement: this.canvas,
            globals: this.globals,
            viewMode: 'docs',
            play: story.autoplay,
        });
    }

    /** The preview of a framed story tells how tall the story is (`embed`): the frame follows it. */
    private onMessage = (event: MessageEvent): void => {
        if (event.source !== this.frame.contentWindow || this.story?.height) {
            return;
        }
        if (isMessage(event.data, 'workbench:resize')) {
            const { height, layout } = event.data;
            this.frame.style.height = layout === 'fullscreen' ? FULLSCREEN_HEIGHT : `${Math.ceil(height)}px`;
        }
    };
}

/** `<ArgTypes of="my-button" />`: the API of an element, from the analysis of the custom elements. */
@customElement('wb-argtypes')
export class ArgTypesElement extends Component {
    /** The tag name of the element. */
    @property({ type: String }) of = '';

    /** The API of the element, once loaded. */
    @state() private reference?: ElementReference | null;
    /** Resolves when the API of the element is loaded. */
    loaded: Promise<void> = Promise.resolve();

    connectedCallback(): void {
        super.connectedCallback();
        styles.addClasses(this, 'wb:block');
    }

    @observe('of')
    protected ofChanged(): void {
        const tag = this.of;
        this.reference = undefined;
        this.loaded = load(tag)
            .then((manifest) => {
                if (tag === this.of) {
                    this.reference = (manifest ? buildReferenceIndex(manifest)[tag] : undefined) ?? null;
                }
            })
            .catch((error: unknown) => {
                console.error(error);
                this.reference = null;
            });
    }

    render(): Template {
        if (this.reference === undefined) {
            return null;
        }
        if (!this.reference?.sections.length) {
            return <p class="wb:text-zinc-500 wb:italic">This component has no documented API.</p>;
        }
        return this.reference.sections.map((section: ReferenceSection) => {
            const typed = section.items.some((item: ReferenceItem) => item.type);
            const defaults = section.items.some((item: ReferenceItem) => item.default !== undefined);
            return (
                <section>
                    <h4
                        id={`api-${section.id}`}
                        class="wb:mt-6 wb:mb-2 wb:text-base">
                        {section.title}
                    </h4>
                    {/* The same widths of the columns in every table, so that they line up one under the other. */}
                    <table class="wb:mt-0 wb:mb-2 wb:table-fixed wb:[&_td]:[overflow-wrap:anywhere]">
                        <thead>
                            <tr>
                                <th class="wb:w-44">Name</th>
                                <th>Description</th>
                                {typed ? (
                                    <th class="wb:w-48">{section.id === 'methods' ? 'Signature' : 'Type'}</th>
                                ) : null}
                                {defaults ? <th class="wb:w-24">Default</th> : null}
                            </tr>
                        </thead>
                        <tbody>
                            {section.items.map((item: ReferenceItem) => (
                                <tr>
                                    <td>
                                        <code>{item.name}</code>
                                        {item.deprecated ? (
                                            <span class="wb:ml-2 wb:rounded-full wb:bg-amber-100 wb:px-1.5 wb:py-px wb:text-[0.6875rem] wb:font-medium wb:text-amber-800">
                                                deprecated
                                            </span>
                                        ) : null}
                                    </td>
                                    <td>
                                        {item.description ?? ''}
                                        {typeof item.deprecated === 'string' ? ` ${item.deprecated}` : ''}
                                    </td>
                                    {typed ? <td>{item.type ? <code>{item.type}</code> : '-'}</td> : null}
                                    {defaults ? (
                                        <td>{item.default !== undefined ? <code>{item.default}</code> : '-'}</td>
                                    ) : null}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
            );
        });
    }
}

/** Where the tab chosen in the code groups is kept: the choice of a tool (a package manager…) is for every page. */
const GROUP_KEY = 'wb:code-group';

interface CodeGroupItem {
    label: string;
    lang: string;
    code: string;
}

/** The code groups of the page, which show the same tab. */
const groups = new Set<CodeGroupElement>();

/** `::: code-group` of the markdown (`remark-docs`): the same snippet for several tools, in tabs. */
@customElement('wb-code-group')
export class CodeGroupElement extends Component {
    /** The tabs, as JSON: `[{ label, lang, code }]`. */
    @property({ type: String }) items = '[]';
    /** The label of the tab on show. */
    @state() private selected?: string;

    /** The tabs. */
    private list: CodeGroupItem[] = [];
    /** The buttons of the tabs. */
    private tabs: HTMLButtonElement[] = [];
    /** The highlighted code of the tabs, with its copy button: made once for the tabs. */
    private codes: HTMLElement[] = [];

    connectedCallback(): void {
        super.connectedCallback();
        // The code of a tab fills the group: the group draws the frame.
        styles.addClasses(
            this,
            'wb:my-4 wb:block wb:overflow-hidden wb:rounded-lg wb:border wb:border-(--wb-code-border) wb:bg-(--wb-code-bg) wb:[&_pre]:m-0 wb:[&_pre]:rounded-none wb:[&_pre]:border-0'
        );
        groups.add(this);
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        groups.delete(this);
    }

    @observe('items')
    protected itemsChanged(): void {
        try {
            const list = JSON.parse(this.items) as unknown;
            this.list = Array.isArray(list) ? (list as CodeGroupItem[]) : [];
        } catch {
            this.list = [];
        }
        this.tabs = this.list.map(() => document.createElement('button'));
        this.codes = this.list.map((item) => {
            const pre = document.createElement('pre');
            pre.append(codeElement(item.code, item.lang));
            return codeBox(pre);
        });
    }

    render(): Template {
        const list = this.list;
        const stored = this.selected ?? readStored<string | null>(GROUP_KEY, null);
        const current = list.some((item) => item.label === stored) ? stored : list[0]?.label;
        return (
            <>
                <div
                    class="wb:flex wb:gap-4 wb:border-b wb:border-(--wb-code-border) wb:px-4"
                    role="tablist">
                    {list.map((item, index) => (
                        <button
                            ref={this.tabs[index]}
                            type="button"
                            role="tab"
                            class="wb:cursor-pointer wb:border-0 wb:border-b-2 wb:border-transparent wb:bg-transparent wb:py-2.5 wb:font-[inherit] wb:text-[0.8125rem] wb:font-medium wb:text-(--wb-code-muted) wb:hover:text-(--wb-code-fg) wb:focus-visible:-outline-offset-2 wb:aria-selected:border-orange-500 wb:aria-selected:text-(--wb-code-fg)"
                            aria-selected={item.label === current ? 'true' : 'false'}
                            tabIndex={item.label === current ? 0 : -1}
                            onclick={() => this.choose(item.label)}
                            onkeydown={(event: KeyboardEvent) => this.move(event, index)}>
                            {item.label}
                        </button>
                    ))}
                </div>
                {list.map((item, index) => (
                    <div
                        role="tabpanel"
                        hidden={item.label !== current}>
                        {this.codes[index]}
                    </div>
                ))}
            </>
        );
    }

    /** Show a tab in every group of the page that has it, and remember it. */
    private choose(label: string): void {
        writeStored(GROUP_KEY, label);
        for (const group of groups) {
            if (group.list.some((item) => item.label === label)) {
                group.selected = label;
            }
        }
    }

    /** The arrow keys move through the tabs. */
    private move(event: KeyboardEvent, index: number): void {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        const count = this.list.length;
        if (!step || !count) {
            return;
        }
        event.preventDefault();
        const next = (index + step + count) % count;
        this.choose((this.list[next] as CodeGroupItem).label);
        this.tabs[next]?.focus();
    }
}

/** The title of an alert and its color, by type. */
const ALERT_TITLES: Record<string, { text: string; color: string }> = {
    note: { text: 'Note', color: 'wb:text-blue-600' },
    tip: { text: 'Tip', color: 'wb:text-green-600' },
    important: { text: 'Important', color: 'wb:text-purple-600' },
    warning: { text: 'Warning', color: 'wb:text-amber-600' },
    caution: { text: 'Caution', color: 'wb:text-red-600' },
};

/** `> [!NOTE]` of the markdown (`remark-docs`): an alert of GitHub. */
@customElement('wb-alert')
export class AlertElement extends Component {
    /** `note`, `tip`, `important`, `warning` or `caution`. */
    @property({ type: String }) type = 'note';

    connectedCallback(): void {
        super.connectedCallback();
        // The border and the background by the `type` attribute, which the default type does not set.
        if (!this.hasAttribute('type')) {
            this.setAttribute('type', this.type);
        }
        styles.addClasses(
            this,
            'wb:my-4 wb:block wb:rounded-r-lg wb:border-l-4 wb:border-zinc-500 wb:bg-zinc-500/8 wb:px-4 wb:py-3 wb:[&>:last-child]:mb-0 wb:[&>:nth-child(2)]:mt-0 wb:[&[type=note]]:border-blue-600 wb:[&[type=note]]:bg-blue-600/8 wb:[&[type=tip]]:border-green-600 wb:[&[type=tip]]:bg-green-600/8 wb:[&[type=important]]:border-purple-600 wb:[&[type=important]]:bg-purple-600/8 wb:[&[type=warning]]:border-amber-600 wb:[&[type=warning]]:bg-amber-600/8 wb:[&[type=caution]]:border-red-600 wb:[&[type=caution]]:bg-red-600/8'
        );
        // Static content of the page, of every type: `alert` would have the screen readers announce it on load.
        this.setAttribute('role', 'note');
    }

    render(): Template {
        const title = ALERT_TITLES[this.type];
        return (
            <>
                <p class={`wb:mt-0 wb:mb-1 wb:font-semibold ${title?.color ?? 'wb:text-zinc-600'}`}>
                    {title?.text ?? this.type}
                </p>
                <slot />
            </>
        );
    }
}

/** `<LinkTo kind="Forms/Button" story="Primary">…</LinkTo>`: a link to a docs page or to a story of the workbench. */
@customElement('wb-link-to')
export class LinkToElement extends Component {
    /** The title of the target. */
    @property({ type: String }) kind = '';
    /** The export name of the story, or `docs` (the default) for the docs page. */
    @property({ type: String }) story?: string;

    render(): Template {
        const docs = !this.story || this.story === 'docs';
        const id = toId(this.kind, docs ? 'Docs' : storyNameFromExport(this.story as string));
        return (
            <a
                href={idUrl(import.meta.env.BASE_URL, entries, docs ? 'docs' : 'story', id)}
                target="_top">
                <slot />
            </a>
        );
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'wb-canvas': CanvasElement;
        'wb-argtypes': ArgTypesElement;
        'wb-code-group': CodeGroupElement;
        'wb-alert': AlertElement;
        'wb-link-to': LinkToElement;
    }
}

/** `<Meta of={Stories} />` or `<Meta title="…" />`: it only matters to the index of the pages. */
export const Meta = (): null => null;
/** `<Canvas of={Stories.Primary} />`: a story of the page. */
export const Canvas = 'wb-canvas';
/** `<ArgTypes of="my-button" />`: the API of an element. */
export const ArgTypes = 'wb-argtypes';
/** `::: code-group` of the markdown (`remark-docs`). */
export const CodeGroup = 'wb-code-group';
/** `> [!NOTE]` of the markdown (`remark-docs`). */
export const Alert = 'wb-alert';
/** `<LinkTo kind="Forms/Button" story="Primary">…</LinkTo>`. */
export const LinkTo = 'wb-link-to';
