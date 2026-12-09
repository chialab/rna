import type { Template } from '@chialab/dna';
import { readStored, writeStored } from './storage.ts';
import { summaryButton } from './ui.ts';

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
        class="group shrink-0 border-b border-zinc-200 last:border-b-0"
        open={!closed.has(id)}
        ontoggle={(event) => {
            closed[(event.currentTarget as HTMLDetailsElement).open ? 'delete' : 'add'](id);
            writeStored('wb:closed', [...closed]);
        }}>
        <summary class="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase select-none hover:text-zinc-900 [&::-webkit-details-marker]:hidden">
            <span
                aria-hidden="true"
                class="transition-transform group-open:rotate-90">
                ›
            </span>
            {label}
            {actions ? <span class="ml-auto flex items-center gap-1.5">{actions}</span> : null}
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
        class={summaryButton}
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
