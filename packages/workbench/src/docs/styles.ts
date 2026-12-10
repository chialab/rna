/**
 * The utilities of the docs pages, from Tailwind with the `wb` prefix (`tailwind.css`): the stories of a page share
 * its document, so the classes (`wb:flex`) and the variables of the theme (`--wb-color-zinc-200`) of the workbench do
 * not meet the ones of the project. The prose of the MDX pages is styled by `tailwind.css`, the elements of the page
 * have their own classes; here are the ones of the ghost of the page and the ones shared by the chrome built in the
 * browser (`chrome.ts`) and by the markup of the prerendered pages (`headings.ts`).
 */

/** Add the classes of a string of classes to an element: the blocks style the element itself. */
export function addClasses(element: Element, classes: string): void {
    element.classList.add(...classes.split(' ').filter(Boolean));
}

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

/** The headings show the link to themselves on hover. */
export const heading = 'wb:group/heading wb:relative wb:scroll-mt-4';
export const anchor =
    'wb:ml-[0.4em] wb:font-normal wb:text-zinc-400 wb:no-underline wb:opacity-0 wb:group-hover/heading:opacity-100 wb:focus-visible:opacity-100';

export const tocTitle = 'wb:mt-0 wb:mb-3 wb:text-xs wb:font-semibold wb:tracking-wider wb:text-zinc-900 wb:uppercase';
export const tocList = 'wb:m-0 wb:list-none wb:border-l wb:border-zinc-200 wb:p-0';
export const tocLink =
    'wb:-ml-px wb:block wb:border-l wb:border-transparent wb:py-1.5 wb:pl-3 wb:text-zinc-500 wb:no-underline wb:hover:text-zinc-900 wb:aria-[current]:border-zinc-900 wb:aria-[current]:font-medium wb:aria-[current]:text-zinc-900';
export const tocSubLink = `${tocLink} wb:pl-6`;
