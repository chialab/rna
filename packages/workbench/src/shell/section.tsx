import type { Template } from '@chialab/dna';
import { readStored, writeStored } from '../core/storage.ts';

/**
 * The accordion sections of the side panel. Which ones are closed is remembered, so the state lives here and the
 * sections are plain components.
 */

const closed = new Set<string>(readStored<string[]>('wb:closed', ['source', 'a11y', 'tests']));

export const Section = ({
    id,
    label,
    actions,
    children,
}: {
    id: string;
    label: Template;
    actions?: Template;
    children?: Template;
}): Template => (
    <details
        class="wb:group wb:shrink-0 wb:border-b wb:border-zinc-200 wb:last:border-b-0"
        open={!closed.has(id)}
        ontoggle={(event) => {
            closed[(event.currentTarget as HTMLDetailsElement).open ? 'delete' : 'add'](id);
            writeStored('wb:closed', [...closed]);
        }}>
        <summary class="wb:flex wb:cursor-pointer wb:list-none wb:items-center wb:gap-2 wb:px-4 wb:py-3 wb:text-[11px] wb:font-semibold wb:tracking-wider wb:text-zinc-500 wb:uppercase wb:select-none wb:hover:text-zinc-900 wb:[&::-webkit-details-marker]:hidden">
            <span
                aria-hidden="true"
                class="wb:transition-transform wb:group-open:rotate-90">
                ›
            </span>
            {label}
            {actions ? <span class="wb:ml-auto wb:flex wb:items-center wb:gap-1.5">{actions}</span> : null}
        </summary>
        {children}
    </details>
);

/**
 * A button in the title of a section. With `reveal` (the default) the section opens too, because running something
 * shows what it produces; the click never toggles the section by itself.
 */
export const SectionAction = ({
    label,
    run,
    disabled,
    reveal = true,
}: {
    label: Template;
    run: () => void;
    disabled?: boolean;
    reveal?: boolean;
}): Template => (
    <button
        type="button"
        class="wb:inline-flex wb:cursor-pointer wb:items-center wb:justify-center wb:rounded-md wb:border wb:border-zinc-300 wb:bg-white wb:px-2 wb:py-0.5 wb:text-[11px] wb:font-medium wb:tracking-normal wb:text-zinc-700 wb:normal-case wb:shadow-xs wb:transition-colors wb:hover:bg-zinc-50 wb:hover:text-zinc-900 wb:disabled:cursor-default wb:disabled:opacity-50"
        disabled={disabled}
        onclick={(event: MouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
            const details = (event.currentTarget as HTMLElement).closest('details');
            if (reveal && details) {
                // Its `toggle` event remembers the section as open.
                details.open = true;
            }
            run();
        }}>
        {label}
    </button>
);
