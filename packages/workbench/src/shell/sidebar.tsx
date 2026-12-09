import { brand, commit, globalTypes, links, tags as tagStyles, title, version } from 'virtual:workbench/config';
import { entries } from 'virtual:workbench/index';
import type { Template } from '@chialab/dna';
import type { Args, IndexEntry } from '@chialab/vite-plugin-csf';
import { highlightParts } from '../core/fuzzy.ts';
import { routeUrl } from '../core/routes.ts';
import type { TagColor } from '../options.ts';
import { iconElement } from './icons.ts';
import { buildToc, type TocComponent } from './toc.ts';
import { field } from './ui.ts';

/** Classes of the tag badges, by the color of the configured tag. */
const TAG_COLORS: Record<TagColor, string> = {
    zinc: 'bg-zinc-50 text-zinc-600 ring-zinc-500/20',
    amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    violet: 'bg-violet-50 text-violet-700 ring-violet-600/20',
    sky: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

/** The stories sidebar: logo, links, theme switch, search and the tree of components. */

/** The base URL of the site: the home page, and the root of the paths of the entries. */
export const BASE_URL: string = import.meta.env.BASE_URL;

/** `/interaction/button/with-icon/?args=…`, the URL of an entry in the shell. */
export const entryPath = (entry: IndexEntry, args: Args = {}): string => routeUrl(BASE_URL, entry, args);

/** A label with the characters matched by the search highlighted. */
const Label = ({ text, search }: { text: string; search: string }): Template => {
    if (!search.trim()) {
        return text;
    }
    return highlightParts(search, text).map((part) =>
        part.match ? <mark class="rounded-xs bg-amber-200/70 text-inherit">{part.text}</mark> : part.text
    );
};

/** The URL of the home page: the base URL, which shows the first page of the sidebar. */
export const homeHref: string = BASE_URL;

/** The logo links to the home page. */
export const Logo = (): Template => (
    <a
        href={homeHref}
        data-route=""
        aria-label={title}
        class="flex min-w-0 items-center">
        {brand.logo ? (
            <>
                <img
                    src={`${import.meta.env.BASE_URL}${brand.logo.src}`}
                    alt={brand.logo.withTitle ? '' : brand.logo.alt}
                    style={{ height: `${brand.logo.height}px` }}
                    class="w-auto"
                />
                {brand.logo.withTitle ? (
                    <span class="ml-2 text-base font-semibold tracking-normal text-zinc-950 uppercase">{title}</span>
                ) : null}
            </>
        ) : (
            <span class="text-base font-semibold tracking-tight text-zinc-900">{title}</span>
        )}
    </a>
);

const iconButton =
    'inline-flex size-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-500';

/** The configured links and the theme switch, which cycles through the options of the `theme` global. */
export const HeaderLinks = ({
    theme: current,
    onTheme,
}: {
    theme?: string;
    onTheme: (value: string) => void;
}): Template => {
    const themes = globalTypes.find((type) => type.id === 'theme');
    const theme = current ?? themes?.default ?? 'auto';
    const options = themes?.options ?? [];
    const next = options[(options.findIndex((option) => option.value === theme) + 1) % (options.length || 1)];
    const themeLabel = `Theme: ${options.find((option) => option.value === theme)?.label ?? theme}. Switch to ${next?.label}`;
    return (
        <ul class="m-0 flex shrink-0 list-none items-center gap-0.5 p-0">
            {links.map((item) => (
                <li>
                    <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={item.label}
                        aria-label={item.label}
                        class={item.icon ? iconButton : `${iconButton} w-auto px-1.5 text-xs`}>
                        {item.icon ? iconElement(item.icon) : item.label}
                    </a>
                </li>
            ))}
            {next ? (
                <li>
                    <button
                        type="button"
                        class={`${iconButton} cursor-pointer`}
                        title={themeLabel}
                        aria-label={themeLabel}
                        onclick={() => onTheme(next.value)}>
                        {iconElement(theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'system')}
                    </button>
                </li>
            ) : null}
        </ul>
    );
};

export interface TocActions {
    /** The title of the component of the selected entry, and what the search is looking for. */
    selected?: IndexEntry;
    search: string;
    expanded: Set<string>;
    /** URL of the preview of an entry alone. */
    previewUrl: (entry: IndexEntry) => string;
}

/** A link to an entry; the stories also get a button that opens them alone in a new tab. */
export const Link = ({
    entry,
    label = entry.name,
    toc,
}: {
    entry: IndexEntry;
    label?: string;
    toc: Pick<TocActions, 'selected' | 'search' | 'previewUrl'>;
}): Template => {
    const current = entry.id === toc.selected?.id;
    // Only stories can be isolated: a docs page is not meant to be seen alone.
    const isolate = entry.type !== 'docs';
    return (
        <div class="group/item relative">
            <a
                href={entryPath(entry)}
                data-route=""
                aria-current={current ? 'page' : undefined}
                class={`block truncate rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${isolate ? 'group-focus-within/item:pr-8 group-hover/item:pr-8' : ''} ${current ? 'bg-zinc-200/70 font-medium text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900'}`}>
                <Label
                    text={label}
                    search={toc.search}
                />
            </a>
            {isolate ? (
                <a
                    href={toc.previewUrl(entry)}
                    target="_blank"
                    rel="noreferrer"
                    data-isolate=""
                    title="Isolate: open alone in a new tab"
                    aria-label={`Isolate ${label}`}
                    class="absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded text-zinc-500 opacity-0 transition-opacity group-focus-within/item:opacity-100 group-hover/item:opacity-100 hover:bg-zinc-300/60 hover:text-zinc-900 focus-visible:opacity-100">
                    {iconElement('isolate')}
                </a>
            ) : null}
        </div>
    );
};

const Component = ({
    component,
    toc,
    onToggle,
}: {
    component: TocComponent;
    toc: TocActions;
    onToggle: (component: TocComponent) => void;
}): Template => (
    <details open={toc.search.trim().length > 0 || toc.expanded.has(component.title)}>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: <summary> is natively interactive. */}
        <summary
            onclick={(event: MouseEvent) => {
                event.preventDefault();
                onToggle(component);
            }}
            class="flex cursor-pointer list-none items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-zinc-800 transition-colors select-none hover:bg-zinc-200/60 [&::-webkit-details-marker]:hidden">
            <span class="flex-1 truncate">
                <Label
                    text={component.label}
                    search={toc.search}
                />
            </span>
            {component.tags
                .map((tag) => tagStyles[tag])
                .filter((style) => style?.label)
                .map((style) => (
                    <span
                        class={`rounded-full px-1.5 py-px text-[10px] font-medium ring-1 ring-inset ${TAG_COLORS[style?.color ?? 'zinc']}`}>
                        {style?.label}
                    </span>
                ))}
        </summary>
        <ul class="mt-0.5 mb-1 ml-3.5 flex flex-col gap-px border-l border-zinc-300/70 pl-2">
            {component.stories.map((story) => (
                <li>
                    <Link
                        entry={story}
                        toc={toc}
                    />
                </li>
            ))}
        </ul>
    </details>
);

/** Search field and tree of the stories, plus the version of the build. */
export const Toc = ({
    toc,
    searchField,
    onSearch,
    onOpen,
    onToggle,
}: {
    toc: TocActions;
    /** The element of the search field. */
    searchField: HTMLInputElement;
    onSearch: (value: string) => void;
    /** Open an entry: the best match of the search, on Enter. */
    onOpen: (entry: IndexEntry) => void;
    /** Click on the header of a component. */
    onToggle: (component: TocComponent) => void;
}): Template => {
    const sections = buildToc(entries, toc.search);
    return (
        <nav
            aria-label="Stories"
            class="flex flex-col gap-1 p-3 pb-8">
            <input
                ref={searchField}
                type="search"
                placeholder="Find stories (press / to search)"
                aria-label="Find stories"
                class={`${field} mb-2`}
                value={toc.search}
                oninput={(event) => onSearch((event.target as HTMLInputElement).value)}
                onkeydown={(event: KeyboardEvent) => {
                    const input = event.target as HTMLInputElement;
                    if (event.key === 'Escape') {
                        // Clear the search, then leave the field.
                        event.preventDefault();
                        if (input.value) {
                            onSearch('');
                        } else {
                            input.blur();
                        }
                    } else if (event.key === 'Enter') {
                        // Open the best match.
                        event.preventDefault();
                        const best = sections[0]?.components[0]?.stories[0];
                        if (best) {
                            onOpen(best);
                        }
                    }
                }}
            />
            {sections.length ? null : <p class="text-sm text-zinc-500">No stories found.</p>}
            {sections.map((section) => {
                // Pages with only a docs entry (Home, Theming, ...) are plain links, without a section of their own.
                const pages = section.components.every(
                    (component) => component.stories.length === 1 && component.stories[0]?.type === 'docs'
                );
                return (
                    <section>
                        {pages ? null : (
                            <h2 class="px-2.5 pt-5 pb-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                                {section.label}
                            </h2>
                        )}
                        <ul class="flex flex-col gap-px">
                            {section.components.map((component) => (
                                <li>
                                    {pages && component.stories[0] ? (
                                        <Link
                                            entry={component.stories[0]}
                                            label={component.label}
                                            toc={toc}
                                        />
                                    ) : (
                                        <Component
                                            component={component}
                                            toc={toc}
                                            onToggle={onToggle}
                                        />
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                );
            })}
            <p
                class="mt-4 px-2 font-mono text-xs text-zinc-400 select-none"
                title={commit ? `${version} (${commit.slice(0, 7)})` : undefined}>
                {version === '0.0.0' ? 'dev' : `v${version}`}
            </p>
        </nav>
    );
};
