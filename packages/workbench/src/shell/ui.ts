/** Tailwind class sets shared by the native form elements of the shell. */

export const field =
    '[font-family:inherit] w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[13px] text-zinc-900 shadow-xs transition-colors placeholder:text-zinc-400 hover:border-zinc-400 focus:border-orange-500 focus:outline-none focus:ring-3 focus:ring-orange-500/20 disabled:opacity-50';

/** Native `<select>`: the chevron is drawn by `.wb-select` in shell.css. */
export const select: string = `wb-select ${field} appearance-none pr-8`;

export const button =
    'inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 shadow-xs transition-colors hover:bg-zinc-50 hover:text-zinc-900 disabled:opacity-50 aria-pressed:border-orange-300 aria-pressed:bg-orange-50 aria-pressed:text-orange-900';

/** Compact button for the title of an accordion section (Run, Cancel, Reset). */
export const summaryButton =
    'inline-flex cursor-pointer items-center justify-center rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium tracking-normal text-zinc-700 normal-case shadow-xs transition-colors hover:bg-zinc-50 hover:text-zinc-900 disabled:cursor-default disabled:opacity-50';
