/**
 * The utilities of the docs pages, from Tailwind with the `wb` prefix (`tailwind.css`): the stories of a page share
 * its document, so the classes (`wb:flex`) and the variables of the theme (`--wb-color-zinc-200`) of the workbench do
 * not meet the ones of the project. The prose of the MDX pages is styled by `tailwind.css`; everything the workbench
 * adds around it (the page, the blocks, the copy buttons, the "On this page" list) is here, shared by the elements,
 * by the chrome built in the browser (`chrome.ts`) and by the markup of the prerendered pages (`headings.ts`).
 */

/** Add the classes of a string of classes to an element: the blocks style the element itself. */
export function addClasses(element: Element, classes: string): void {
    element.classList.add(...classes.split(' ').filter(Boolean));
}

/** Remove the classes of a string of classes from an element. */
export function removeClasses(element: Element, classes: string): void {
    element.classList.remove(...classes.split(' ').filter(Boolean));
}

export const layout = 'wb:flex wb:items-start wb:justify-center';
export const content = 'wb-docs-content wb:min-w-0 wb:max-w-[52rem] wb:flex-[0_1_52rem] wb:p-8';
export const toc =
    'wb:sticky wb:top-0 wb:hidden wb:max-h-screen wb:w-60 wb:flex-none wb:overflow-y-auto wb:py-8 wb:pr-6 wb:text-[0.8125rem] wb:min-[1100px]:[&:not([hidden])]:block';

export const ghost =
    'wb-docs-ghost wb:fixed wb:inset-0 wb:z-10 wb:flex wb:items-start wb:justify-center wb:overflow-hidden wb:bg-white';
export const ghostPage =
    'wb:flex wb:min-w-0 wb:flex-[0_1_52rem] wb:flex-col wb:gap-3 wb:p-8 wb:motion-safe:animate-pulse';
export const ghostOutline =
    'wb:mt-15 wb:hidden wb:w-60 wb:flex-none wb:flex-col wb:gap-3 wb:border-l wb:border-zinc-200 wb:py-1 wb:pr-6 wb:motion-safe:animate-pulse wb:min-[1100px]:flex';
export const ghostTitle = 'wb:mb-4 wb:h-9 wb:w-2/5 wb:rounded wb:bg-zinc-200';
export const ghostHeading = 'wb:mt-4 wb:mb-2 wb:h-6 wb:w-[30%] wb:rounded wb:bg-zinc-200';
export const ghostLine = 'wb:h-3.5 wb:rounded wb:bg-zinc-200';
export const ghostOutlineLine = 'wb:h-3 wb:rounded wb:bg-zinc-200';
export const ghostCanvas = 'wb:my-4 wb:h-56 wb:rounded-lg wb:bg-zinc-100';

export const errorBox =
    'wb:fixed wb:inset-0 wb:z-20 wb:m-0 wb:overflow-auto wb:bg-rose-50 wb:p-8 wb:font-mono wb:text-sm wb:whitespace-pre-wrap wb:text-rose-900';
export const empty = 'wb:text-zinc-500 wb:italic';
export const error = 'wb:text-rose-700';

/** A story in the page: its floating content (menus, tooltips) is not clipped. */
export const canvas = 'wb:my-4 wb:block wb:rounded-lg wb:border wb:border-zinc-200 wb:[&[framed]]:overflow-hidden';
export const canvasStory = 'wb-canvas-story wb:p-4';
/** The height of the frame until the preview tells the one of the story. */
export const canvasFrame = 'wb:block wb:h-30 wb:w-full wb:border-0';
/** The canvas does not clip its content: the link follows its rounded corners. */
export const canvasOpen =
    'wb:flex wb:items-center wb:gap-1 wb:rounded-b-[calc(var(--wb-radius-lg)-1px)] wb:border-t wb:border-zinc-200 wb:bg-zinc-50 wb:px-4 wb:py-3 wb:text-xs wb:font-medium wb:text-zinc-600 wb:no-underline wb:after:content-["→"] wb:hover:text-zinc-900';

export const group =
    'wb:my-4 wb:block wb:overflow-hidden wb:rounded-lg wb:border wb:border-(--wb-code-border) wb:bg-(--wb-code-bg)';
export const groupTabs = 'wb:flex wb:gap-4 wb:border-b wb:border-(--wb-code-border) wb:px-4';
export const groupTab =
    'wb:cursor-pointer wb:border-0 wb:border-b-2 wb:border-transparent wb:bg-transparent wb:py-2.5 wb:font-[inherit] wb:text-[0.8125rem] wb:font-medium wb:text-(--wb-code-muted) wb:hover:text-(--wb-code-fg) wb:focus-visible:-outline-offset-2 wb:aria-selected:border-orange-500 wb:aria-selected:text-(--wb-code-fg)';
/** The code of a tab fills the group: the group draws the frame. */
export const groupCode = 'wb:[&_.wb-docs-code]:m-0 wb:[&_pre]:m-0 wb:[&_pre]:rounded-none wb:[&_pre]:border-0';

export const alert =
    'wb:my-4 wb:block wb:rounded-r-lg wb:border-l-4 wb:px-4 wb:py-3 wb:[&>:last-child]:mb-0 wb:[&>:nth-child(2)]:mt-0';
export const alertTitle = 'wb:mt-0 wb:mb-1 wb:font-semibold';
/** Border, background and title color by type of alert. */
export const alertTypes: Record<string, { box: string; title: string }> = {
    note: { box: 'wb:border-blue-600 wb:bg-blue-600/8', title: 'wb:text-blue-600' },
    tip: { box: 'wb:border-green-600 wb:bg-green-600/8', title: 'wb:text-green-600' },
    important: { box: 'wb:border-purple-600 wb:bg-purple-600/8', title: 'wb:text-purple-600' },
    warning: { box: 'wb:border-amber-600 wb:bg-amber-600/8', title: 'wb:text-amber-600' },
    caution: { box: 'wb:border-red-600 wb:bg-red-600/8', title: 'wb:text-red-600' },
};
export const alertFallback = { box: 'wb:border-zinc-500 wb:bg-zinc-500/8', title: 'wb:text-zinc-600' };

export const apiTitle = 'wb:mt-6 wb:mb-2 wb:text-base';
/** The same widths of the columns in every table of the API, so that they line up one under the other. */
export const apiTable = 'wb:mt-0 wb:mb-2 wb:table-fixed wb:[&_td]:[overflow-wrap:anywhere]';
export const apiColName = 'wb:w-44';
export const apiColType = 'wb:w-48';
export const apiColDefault = 'wb:w-24';
export const deprecated =
    'wb:ml-2 wb:rounded-full wb:bg-amber-100 wb:px-1.5 wb:py-px wb:text-[0.6875rem] wb:font-medium wb:text-amber-800';

const button =
    'wb:inline-flex wb:cursor-pointer wb:items-center wb:gap-1.5 wb:rounded-lg wb:border wb:font-[inherit] wb:text-xs wb:font-medium wb:transition-colors wb:data-[state=copied]:border-green-600 wb:data-[state=copied]:text-green-700 wb:data-[state=failed]:border-red-600 wb:data-[state=failed]:text-red-700';
/** The box around a code block, with its copy button. */
export const codeBox = 'wb:group/code wb:relative wb:my-4 wb:[&>pre]:m-0';
export const copyButton = `${button} wb:absolute wb:top-2 wb:right-2 wb:border-(--wb-code-border) wb:bg-(--wb-code-bg) wb:px-2 wb:py-1 wb:text-(--wb-code-muted) wb:opacity-0 wb:hover:text-(--wb-code-fg) wb:focus-visible:opacity-100 wb:group-hover/code:opacity-100 wb:data-[state]:opacity-100`;
export const actionsBar = 'wb:float-right wb:mt-1 wb:mb-2 wb:ml-4';
export const actionButton = `${button} wb:border-zinc-200 wb:bg-white wb:px-3 wb:py-1.5 wb:text-zinc-600 wb:hover:bg-zinc-100 wb:hover:text-zinc-900`;
export const announcer = 'wb:sr-only';
export const block = 'wb:block';

/** The headings show the link to themselves on hover. */
export const heading = 'wb:group/heading wb:relative wb:scroll-mt-4';
export const anchor =
    'wb:ml-[0.4em] wb:font-normal wb:text-zinc-400 wb:no-underline wb:opacity-0 wb:group-hover/heading:opacity-100 wb:focus-visible:opacity-100';

export const tocTitle = 'wb:mt-0 wb:mb-3 wb:text-xs wb:font-semibold wb:tracking-wider wb:text-zinc-900 wb:uppercase';
export const tocList = 'wb:m-0 wb:list-none wb:border-l wb:border-zinc-200 wb:p-0';
export const tocLink =
    'wb:-ml-px wb:block wb:border-l wb:border-transparent wb:py-1.5 wb:pl-3 wb:text-zinc-500 wb:no-underline wb:hover:text-zinc-900 wb:aria-[current]:border-zinc-900 wb:aria-[current]:font-medium wb:aria-[current]:text-zinc-900';
export const tocSubLink = `${tocLink} wb:pl-6`;

/** The design tokens: a grid of cards, or a list. */
export const tokenGrid = 'wb:my-4 wb:grid wb:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] wb:gap-4';
export const tokenList = 'wb:my-4 wb:flex wb:flex-col wb:divide-y wb:divide-zinc-200';
export const tokenCard = 'wb:flex wb:flex-col wb:gap-1 wb:text-sm';
/** The card of a token, by type. */
export const tokenTypes: Record<string, string> = {
    background: 'wb:min-h-24 wb:justify-end wb:rounded-lg wb:border wb:border-zinc-200 wb:p-2',
    color: '',
    shadow: 'wb:min-h-24 wb:justify-end wb:rounded-lg wb:border wb:border-zinc-200 wb:p-2',
    radius: 'wb:min-h-24 wb:justify-end wb:border wb:border-zinc-300 wb:bg-zinc-100 wb:p-2',
    spacing: 'wb:rounded-lg wb:border wb:border-zinc-200 wb:p-2',
    size: 'wb:gap-0 wb:py-2',
    family: 'wb:gap-0 wb:py-2',
    weight: 'wb:gap-0 wb:py-2',
};
export const tokenFallback = 'wb:rounded-lg wb:border wb:border-zinc-200 wb:p-2';
export const tokenBar = 'wb:my-1 wb:h-(--wb-token) wb:bg-red-400';
export const tokenSample = 'wb:m-0 wb:text-[length:inherit] wb:leading-snug';
export const tokenCaption = 'wb:flex wb:w-full wb:min-w-0 wb:flex-col wb:opacity-70';
/** Readable over a swatch, whatever its color. */
export const tokenPlate = 'wb:flex wb:w-full wb:min-w-0 wb:flex-col wb:rounded wb:bg-white/85 wb:p-1 wb:text-zinc-900';
export const tokenCopy =
    'wb:m-0 wb:block wb:w-full wb:max-w-full wb:cursor-copy wb:truncate wb:rounded wb:border-0 wb:bg-transparent wb:p-0 wb:text-left wb:font-mono wb:text-xs wb:text-inherit wb:hover:bg-current/10';
