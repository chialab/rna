/** Tailwind class sets shared by the native form elements of the shell. */

export const field =
    'wb:[font-family:inherit] wb:w-full wb:rounded-lg wb:border wb:border-zinc-300 wb:bg-white wb:px-2.5 wb:py-1.5 wb:text-[13px] wb:text-zinc-900 wb:shadow-xs wb:transition-colors wb:placeholder:text-zinc-400 wb:hover:border-zinc-400 wb:focus:border-orange-500 wb:focus:outline-none wb:focus:ring-3 wb:focus:ring-orange-500/20 wb:disabled:opacity-50';

/** Native `<select>`: the chevron is drawn by `.wb-select` in `shell.css`. */
export const select: string = `wb-select ${field} wb:appearance-none wb:pr-8`;

export const button =
    'wb:inline-flex wb:items-center wb:justify-center wb:rounded-lg wb:border wb:border-zinc-300 wb:bg-white wb:px-2.5 wb:py-1 wb:text-xs wb:font-medium wb:text-zinc-700 wb:shadow-xs wb:transition-colors wb:hover:bg-zinc-50 wb:hover:text-zinc-900 wb:disabled:opacity-50 wb:aria-pressed:border-orange-300 wb:aria-pressed:bg-orange-50 wb:aria-pressed:text-orange-900';
