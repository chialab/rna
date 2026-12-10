import { brand, commit, globalTypes, links, tags as tagStyles, title, version } from 'virtual:workbench/config';
import { entries } from 'virtual:workbench/index';
import type { Template } from '@chialab/dna';
import type { Args } from '@chialab/vite-plugin-csf';
import type { Entry } from '../core/entry.ts';
import { highlightParts } from '../core/fuzzy.ts';
import { routeUrl } from '../core/routes.ts';
import type { TagColor } from '../options.ts';
import { iconElement } from './icons.ts';
import { buildToc, type TocComponent } from './toc.ts';
import { field } from './ui.ts';

/** Classes of the tag badges, by the color of the configured tag. */
const TAG_COLORS: Record<TagColor, string> = {
    zinc: 'wb:bg-zinc-50 wb:text-zinc-600 wb:ring-zinc-500/20',
    amber: 'wb:bg-amber-50 wb:text-amber-700 wb:ring-amber-600/20',
    violet: 'wb:bg-violet-50 wb:text-violet-700 wb:ring-violet-600/20',
    sky: 'wb:bg-sky-50 wb:text-sky-700 wb:ring-sky-600/20',
    emerald: 'wb:bg-emerald-50 wb:text-emerald-700 wb:ring-emerald-600/20',
    rose: 'wb:bg-rose-50 wb:text-rose-700 wb:ring-rose-600/20',
};

/** The stories sidebar: logo, links, theme switch, search and the tree of components. */

/** The base URL of the site: the home page, and the root of the paths of the entries. */
export const BASE_URL: string = import.meta.env.BASE_URL;

/** `/interaction/button/with-icon/?args=…`, the URL of an entry in the shell. */
export const entryPath = (entry: Entry, args: Args = {}): string => routeUrl(BASE_URL, entry, args);

/** A label with the characters matched by the search highlighted. */
const Label = ({ text, search }: { text: string; search: string }): Template => {
    if (!search.trim()) {
        return text;
    }
    return highlightParts(search, text).map((part) =>
        part.match ? <mark class="wb:rounded-xs wb:bg-amber-200/70 wb:text-inherit">{part.text}</mark> : part.text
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
        class="wb:flex wb:min-w-0 wb:items-center">
        {brand.logo ? (
            <>
                <img
                    src={`${import.meta.env.BASE_URL}${brand.logo.src}`}
                    alt={brand.logo.withTitle ? '' : brand.logo.alt}
                    style={{ height: `${brand.logo.height}px` }}
                    class="wb:w-auto"
                />
                {brand.logo.withTitle ? (
                    <span class="wb:ml-2 wb:text-base wb:font-semibold wb:tracking-normal wb:text-zinc-950 wb:uppercase">
                        {title}
                    </span>
                ) : null}
            </>
        ) : (
            <span class="wb:text-base wb:font-semibold wb:tracking-tight wb:text-zinc-900">{title}</span>
        )}
    </a>
);

const iconButton =
    'wb:inline-flex wb:size-7 wb:items-center wb:justify-center wb:rounded-md wb:text-zinc-500 wb:transition-colors wb:hover:bg-zinc-100 wb:hover:text-zinc-900 wb:focus-visible:outline-2 wb:focus-visible:outline-offset-1 wb:focus-visible:outline-orange-500';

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
        <ul class="wb:m-0 wb:flex wb:shrink-0 wb:list-none wb:items-center wb:gap-0.5 wb:p-0">
            {links.map((item) => (
                <li>
                    <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={item.label}
                        aria-label={item.label}
                        class={item.icon ? iconButton : `${iconButton} wb:w-auto wb:px-1.5 wb:text-xs`}>
                        {item.icon ? iconElement(item.icon) : item.label}
                    </a>
                </li>
            ))}
            {next ? (
                <li>
                    <button
                        type="button"
                        class={`${iconButton} wb:cursor-pointer`}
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
    selected?: Entry;
    search: string;
    expanded: Set<string>;
    /** URL of the preview of an entry alone. */
    previewUrl: (entry: Entry) => string;
}

/** A link to an entry; the stories also get a button that opens them alone in a new tab. */
export const Link = ({
    entry,
    label = entry.name,
    toc,
}: {
    entry: Entry;
    label?: string;
    toc: Pick<TocActions, 'selected' | 'search' | 'previewUrl'>;
}): Template => {
    const current = entry.id === toc.selected?.id;
    // Only stories can be isolated: a docs page is not meant to be seen alone.
    const isolate = entry.type !== 'docs';
    return (
        <div class="wb:group/item wb:relative">
            <a
                href={entryPath(entry)}
                data-route=""
                aria-current={current ? 'page' : undefined}
                class={`wb:block wb:truncate wb:rounded-md wb:px-2.5 wb:py-1.5 wb:text-[13px] wb:transition-colors ${isolate ? 'wb:group-focus-within/item:pr-8 wb:group-hover/item:pr-8' : ''} ${current ? 'wb:bg-zinc-200/70 wb:font-medium wb:text-zinc-900' : 'wb:text-zinc-600 wb:hover:bg-zinc-200/60 wb:hover:text-zinc-900'}`}>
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
                    class="wb:absolute wb:top-1/2 wb:right-1.5 wb:inline-flex wb:size-6 wb:-translate-y-1/2 wb:items-center wb:justify-center wb:rounded wb:text-zinc-500 wb:opacity-0 wb:transition-opacity wb:group-focus-within/item:opacity-100 wb:group-hover/item:opacity-100 wb:hover:bg-zinc-300/60 wb:hover:text-zinc-900 wb:focus-visible:opacity-100">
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
            class="wb:flex wb:cursor-pointer wb:list-none wb:items-center wb:gap-2 wb:rounded-md wb:px-2.5 wb:py-1.5 wb:text-sm wb:font-medium wb:text-zinc-800 wb:transition-colors wb:select-none wb:hover:bg-zinc-200/60 wb:[&::-webkit-details-marker]:hidden">
            <span class="wb:flex-1 wb:truncate">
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
                        class={`wb:rounded-full wb:px-1.5 wb:py-px wb:text-[10px] wb:font-medium wb:ring-1 wb:ring-inset ${TAG_COLORS[style?.color ?? 'zinc']}`}>
                        {style?.label}
                    </span>
                ))}
        </summary>
        <ul class="wb:mt-0.5 wb:mb-1 wb:ml-3.5 wb:flex wb:flex-col wb:gap-px wb:border-l wb:border-zinc-300/70 wb:pl-2">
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
    onOpen: (entry: Entry) => void;
    /** Click on the header of a component. */
    onToggle: (component: TocComponent) => void;
}): Template => {
    const sections = buildToc(entries, toc.search);
    return (
        <nav
            aria-label="Stories"
            class="wb:flex wb:flex-col wb:gap-1 wb:p-3 wb:pb-8">
            <input
                ref={searchField}
                type="search"
                placeholder="Find stories (press / to search)"
                aria-label="Find stories"
                class={`${field} wb:mb-2`}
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
            {sections.length ? null : <p class="wb:text-sm wb:text-zinc-500">No stories found.</p>}
            {sections.map((section) => {
                // Pages with only a docs entry (Home, Theming, ...) are plain links, without a section of their own.
                const pages = section.components.every(
                    (component) => component.stories.length === 1 && component.stories[0]?.type === 'docs'
                );
                return (
                    <section>
                        {pages ? null : (
                            <h2 class="wb:px-2.5 wb:pt-5 wb:pb-1.5 wb:text-[11px] wb:font-semibold wb:tracking-wider wb:text-zinc-400 wb:uppercase">
                                {section.label}
                            </h2>
                        )}
                        <ul class="wb:flex wb:flex-col wb:gap-px">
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
                class="wb:mt-4 wb:px-2 wb:font-mono wb:text-xs wb:text-zinc-400 wb:select-none"
                title={commit ? `${version} (${commit.slice(0, 7)})` : undefined}>
                {version === '0.0.0' ? 'dev' : `v${version}`}
            </p>
        </nav>
    );
};
